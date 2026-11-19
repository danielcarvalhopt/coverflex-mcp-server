import { promises as fs } from 'fs';
import { dirname } from 'path';
import type {
  AuthTokens,
  LoginResponse202,
  TrustUserAgentResponse,
  SCAChallenge,
} from '../types/index.js';

export interface CoverflexClientConfig {
  email: string;
  password: string;
  tokenFilePath?: string;
  baseUrl?: string;
  version?: string;
  channel?: string;
  language?: string;
}

export class CoverflexOTPRequiredError extends Error {
  public otp_channel: string;
  public phone_last_digits: string;

  constructor(otpChannel: string, phoneLastDigits: string) {
    super(
      `OTP is required via ${otpChannel || 'sms'} (phone ending ${phoneLastDigits || 'unknown'}). Call coverflex_submit_otp with {otp}. Do not start another login: each new login request invalidates the previous code. The SMS can arrive late and the code expires.`
    );
    this.name = 'CoverflexOTPRequiredError';
    this.otp_channel = otpChannel;
    this.phone_last_digits = phoneLastDigits;
  }
}

export class CoverflexAPIError extends Error {
  public statusCode: number;
  public response?: unknown;

  constructor(
    message: string,
    statusCode: number,
    response?: unknown
  ) {
    super(message);
    this.name = 'CoverflexAPIError';
    this.statusCode = statusCode;
    this.response = response;
  }
}

export class CoverflexSCARequiredError extends Error {
  public scaChallenge: SCAChallenge;
  public action: string;
  public method = '';
  public path = '';
  public httpStatus = 401;
  public pendingKey = '';
  public alreadyPending = false;

  constructor(
    message: string,
    scaChallenge: SCAChallenge
  ) {
    super(message);
    this.name = 'CoverflexSCARequiredError';
    this.scaChallenge = scaChallenge;
    this.action = scaChallenge.action || '';
    this.pendingKey = scaChallenge.operation_id || '';
  }
}

export interface FormFieldPart {
  name: string;
  value: string;
}

export interface FormFilePart {
  name: string;
  filename: string;
  contentType: string;
  data: Buffer;
}

export interface OutboundRequest {
  method: string;
  path: string;
  jsonBody?: unknown;
  formFields?: FormFieldPart[];
  formFiles?: FormFilePart[];
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  scaToken?: string;
  /** Do not attach or store SCA state. Used for the authenticate call itself. */
  skipSca?: boolean;
}

interface PendingScaOperation {
  key: string;
  action: string;
  serverOperationId?: string;
  method: string;
  path: string;
  query?: OutboundRequest['query'];
  headers?: Record<string, string>;
  jsonBody?: unknown;
  formFields?: FormFieldPart[];
  formFiles?: FormFilePart[];
  expiresAt: number;
}

interface ParsedSca {
  action: string;
  operation_id?: string;
  otp_channel?: string;
  send_to?: string;
  status: number;
}

export class CoverflexClient {
  private email: string;
  private password: string;
  private tokenFilePath: string;
  private baseUrl: string;
  private version: string;
  private channel: string;
  private language: string;
  private tokens: AuthTokens | null = null;
  private pendingOTP: LoginResponse202 | null = null;
  /**
   * A login that can send an SMS runs at most once per process.
   * A trusted-device login (user_agent_token, 201) does not count.
   * A 202 does: that response is what sends the SMS.
   */
  private smsLoginConsumed = false;
  /** Renew an access token this many ms before its JWT exp. Access tokens last ~30 min. */
  private readonly refreshSkewMs = 60_000;
  private scaTokens = new Map<string, string>();
  private pendingSca = new Map<string, PendingScaOperation>();
  private readonly scaTtlMs = 10 * 60 * 1000;

  constructor(config: CoverflexClientConfig) {
    this.email = config.email;
    this.password = config.password;
    this.tokenFilePath = config.tokenFilePath || '.coverflex-tokens.json';
    this.baseUrl = config.baseUrl || 'https://menhir-api.coverflex.com/api';
    this.version = config.version || '1.920.1';
    this.channel = config.channel || 'web';
    this.language = config.language || 'en';
  }

  async initialize(): Promise<'success' | 'otp_required'> {
    await this.loadTokens();
    if (this.tokens?.token) return 'success';
    if (this.pendingOTP) return 'otp_required';
    if (this.smsLoginConsumed) {
      throw new CoverflexAPIError(
        'session expired, OTP may be required. No new login was started, so no extra SMS was sent. Call coverflex_submit_otp with the latest code.',
        401,
        null
      );
    }
    if (!this.tokens?.user_agent_token) this.smsLoginConsumed = true;
    return this.login();
  }

  private async loadTokens(): Promise<void> {
    try {
      const data = await fs.readFile(this.tokenFilePath, 'utf-8');
      this.tokens = JSON.parse(data);
    } catch {
      // Keep whatever is already in memory. A missing file is not a logout.
    }
  }

  private async saveTokens(tokens: AuthTokens): Promise<void> {
    this.tokens = tokens;
    const dir = dirname(this.tokenFilePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(this.tokenFilePath, JSON.stringify(tokens, null, 2), {
      mode: 0o600,
    });
  }

  private getHeaders(includeAuth: boolean = true, scaToken?: string): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-coverflex-version': this.version,
      'x-coverflex-channel': this.channel,
      'x-coverflex-language': this.language,
    };

    if (includeAuth && this.tokens?.token) {
      headers['Authorization'] = `Bearer ${this.tokens.token}`;
    }

    if (scaToken) {
      headers['x-coverflex-sca-token'] = scaToken.startsWith('Bearer ')
        ? scaToken
        : `Bearer ${scaToken}`;
    }

    return headers;
  }

  async login(): Promise<'success' | 'otp_required'> {
    const payload: {
      email: string;
      password: string;
      user_agent_token?: string;
    } = {
      email: this.email,
      password: this.password,
    };

    if (this.tokens?.user_agent_token) {
      payload.user_agent_token = this.tokens.user_agent_token;
    }

    const response = await fetch(`${this.baseUrl}/employee/sessions`, {
      method: 'POST',
      headers: this.getHeaders(false),
      body: JSON.stringify(payload),
    });

    const body = await this.readBody(response);
    if (response.status === 201) {
      const parsed = this.parseSessionTokens(body);
      if (!parsed) {
        throw new CoverflexAPIError(
          'Login succeeded but the token body could not be parsed',
          response.status,
          body
        );
      }
      await this.applySession(parsed.token, parsed.refresh_token);
      this.pendingOTP = null;
      return 'success';
    }

    if (response.status === 202) {
      const data = body as LoginResponse202;
      this.pendingOTP = data;
      this.smsLoginConsumed = true;
      return 'otp_required';
    }

    throw new CoverflexAPIError(
      `Login failed with status ${response.status}`,
      response.status,
      body
    );
  }

  async submitOTP(otp: string): Promise<void> {
    await this.loadTokens();
    const payload = {
      email: this.email,
      password: this.password,
      otp,
    };

    const response = await fetch(`${this.baseUrl}/employee/sessions`, {
      method: 'POST',
      headers: this.getHeaders(false),
      body: JSON.stringify(payload),
    });

    if (response.status === 201) {
      const parsed = this.parseSessionTokens(await response.json());
      if (!parsed) {
        throw new CoverflexAPIError(
          'OTP submission failed with status 201',
          201,
          null
        );
      }
      await this.applySession(parsed.token, parsed.refresh_token);
      this.pendingOTP = null;
      await this.trustUserAgent();
      return;
    }

    const failure = await this.readBody(response);
    throw new CoverflexAPIError(
      `OTP submission failed with status ${response.status}`,
      response.status,
      failure
    );
  }

  async trustUserAgent(): Promise<void> {
    if (!this.tokens?.token) {
      throw new Error('Not authenticated. Call login() first.');
    }

    const response = await fetch(
      `${this.baseUrl}/employee/sessions/trust-user-agent`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({}),
      }
    );

    if (response.status === 201) {
      const data = await response.json() as TrustUserAgentResponse;
      await this.saveTokens({
        token: data.token || this.tokens!.token,
        refresh_token: data.refresh_token || this.tokens!.refresh_token,
        user_agent_token: data.user_agent_token,
      });
      return;
    }

    throw new CoverflexAPIError(
      `Trust user agent failed with status ${response.status}`,
      response.status,
      await response.text()
    );
  }

  private async applySession(token: string, refreshToken: string): Promise<void> {
    await this.saveTokens({
      token,
      refresh_token: refreshToken,
      user_agent_token: this.tokens?.user_agent_token,
    });
  }

  /**
   * Live renew is 200 `{"data":{"access_token","refresh_token"}}`.
   * Any 2xx is accepted. Top-level token/refresh_token is the fallback.
   * The body is null, matching the web client. The refresh token rotates.
   */
  private async tryRenew(): Promise<boolean> {
    if (!this.tokens?.refresh_token) return false;
    const response = await fetch(`${this.baseUrl}/employee/sessions/renew`, {
      method: 'POST',
      headers: {
        ...this.getHeaders(false),
        Authorization: `Bearer ${this.tokens.refresh_token}`,
      },
      body: null,
    });
    const body = await this.readBody(response);
    if (response.status < 200 || response.status >= 300) return false;
    const parsed = this.parseSessionTokens(body);
    if (!parsed) return false;
    await this.applySession(parsed.token, parsed.refresh_token);
    return true;
  }

  /**
   * Renew, then a trusted-device login. The trusted login sends no SMS when it
   * returns 201. A 202 is the SMS, and it counts against the one-SMS guard.
   */
  private async recoverSession(): Promise<'renewed' | 'logged_in' | 'otp_required' | 'failed'> {
    if (await this.tryRenew()) return 'renewed';
    if (!this.tokens?.user_agent_token || this.smsLoginConsumed) return 'failed';
    const result = await this.login();
    return result === 'otp_required' ? 'otp_required' : 'logged_in';
  }

  private parseSessionTokens(body: unknown): { token: string; refresh_token: string } | null {
    if (!body || typeof body !== 'object') return null;
    const record = body as Record<string, unknown>;
    const nested = record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? record.data as Record<string, unknown>
      : undefined;
    const token = this.firstString(nested?.access_token, nested?.token, record.access_token, record.token);
    const refreshToken = this.firstString(nested?.refresh_token, record.refresh_token);
    if (!token || !refreshToken) return null;
    return { token, refresh_token: refreshToken };
  }

  private firstString(...values: unknown[]): string | undefined {
    for (const value of values) {
      if (typeof value === 'string' && value.length > 0) return value;
    }
    return undefined;
  }

  /** JWT exp only. The signature is not verified. Access tokens last about 30 minutes. */
  private accessTokenExpiringSoon(): boolean {
    const token = this.tokens?.token;
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length < 2) return false;
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { exp?: unknown };
      if (typeof payload.exp !== 'number') return false;
      return payload.exp * 1000 <= Date.now() + this.refreshSkewMs;
    } catch {
      return false;
    }
  }

  private otpError(): CoverflexOTPRequiredError {
    return new CoverflexOTPRequiredError(
      this.pendingOTP?.otp_channel || '',
      this.pendingOTP?.phone_last_digits || ''
    );
  }

  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    scaToken?: string
  ): Promise<T> {
    return this.call<T>({ method, path, jsonBody: body, scaToken });
  }

  /**
   * Authenticated request. JSON, empty, or multipart.
   * A 401 with WWW-Authenticate containing SCA (or a 429 that carries otp_channel)
   * stores the exact request and throws CoverflexSCARequiredError.
   * submitScaOtp() verifies the code and replays that request.
   */
  async call<T>(spec: OutboundRequest, retried = false): Promise<T> {
    if (this.pendingOTP && !retried) {
      throw this.otpError();
    }
    if (!this.tokens?.token) {
      const auth = await this.initialize();
      if (auth === 'otp_required' || !this.tokens?.token) {
        throw this.otpError();
      }
    }

    let renewedThisCall = false;
    if (!retried && this.accessTokenExpiringSoon()) {
      const recovered = await this.recoverSession();
      if (recovered === 'otp_required' || !this.tokens?.token) throw this.otpError();
      renewedThisCall = recovered === 'renewed' || recovered === 'logged_in';
    }

    const response = await this.executeFetch(spec);
    const data = await this.readBody(response);
    const sca = this.detectSca(response, data, spec);
    if (sca) {
      throw this.rememberSca(spec, sca);
    }

    if (response.status === 401 && !retried && !renewedThisCall) {
      const recovered = await this.recoverSession();
      if (recovered === 'otp_required') throw this.otpError();
      if (recovered === 'renewed' || recovered === 'logged_in') {
        return this.call<T>(spec, true);
      }
      const rendered = data === null || data === undefined ? '' : ` ${JSON.stringify(data)}`;
      throw new CoverflexAPIError(
        `session expired, OTP may be required. Request failed: ${spec.method} ${spec.path} (401)${rendered}`,
        401,
        data
      );
    }

    if (!response.ok) {
      const rendered = data === null || data === undefined ? '' : ` ${JSON.stringify(data)}`;
      throw new CoverflexAPIError(
        `Request failed: ${spec.method} ${spec.path} (${response.status})${rendered}`,
        response.status,
        data
      );
    }

    return data as T;
  }

  /**
   * POST /employee/sca/authenticate and replay the pending request
   * with x-coverflex-sca-token: Bearer <token>.
   */
  async submitScaOtp(otp: string, operationKey?: string): Promise<unknown> {
    this.prunePendingSca();
    let pending: PendingScaOperation | undefined;
    if (operationKey) {
      pending = this.pendingSca.get(operationKey);
    } else if (this.pendingSca.size === 1) {
      pending = [...this.pendingSca.values()][0];
    } else {
      throw new Error('operation_id is required when more than one SCA challenge is pending');
    }
    if (!pending) {
      throw new Error('No pending SCA operation for that id. It may have expired.');
    }

    const authBody: Record<string, string> = {
      action: pending.action,
      otp,
    };
    if (pending.serverOperationId) {
      authBody.operation_id = pending.serverOperationId;
    }

    const verified = await this.call<{ token?: string }>({
      method: 'POST',
      path: '/employee/sca/authenticate',
      jsonBody: authBody,
      skipSca: true,
    });
    if (!verified?.token) {
      throw new Error('SCA authenticate did not return a token');
    }

    this.scaTokens.set(pending.path, verified.token);
    this.pendingSca.delete(pending.key);
    return this.call({
      method: pending.method,
      path: pending.path,
      jsonBody: pending.jsonBody,
      formFields: pending.formFields,
      formFiles: pending.formFiles,
      headers: pending.headers,
      query: pending.query,
      scaToken: verified.token,
    });
  }

  async get<T>(path: string, query?: OutboundRequest['query']): Promise<T> {
    return this.call<T>({ method: 'GET', path, query });
  }

  private async executeFetch(spec: OutboundRequest): Promise<Response> {
    const url = new URL(`${this.baseUrl}${spec.path}`);
    if (spec.query) {
      for (const [key, value] of Object.entries(spec.query)) {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const hasForm = (spec.formFields?.length ?? 0) > 0 || (spec.formFiles?.length ?? 0) > 0;
    const headers = this.getHeaders(true, spec.scaToken);
    if (!spec.scaToken && !spec.skipSca) {
      const stored = this.scaTokens.get(spec.path);
      if (stored) {
        headers['x-coverflex-sca-token'] = stored.startsWith('Bearer ') ? stored : `Bearer ${stored}`;
      }
    }
    if (hasForm) {
      delete headers['Content-Type'];
    }
    if (spec.headers) {
      for (const [key, value] of Object.entries(spec.headers)) {
        headers[key] = value;
      }
    }
    if (hasForm) {
      delete headers['Content-Type'];
      delete headers['content-type'];
    }

    const init: RequestInit = { method: spec.method, headers };
    if (hasForm) {
      init.body = this.buildFormData(spec);
    } else if (spec.jsonBody !== undefined) {
      init.body = JSON.stringify(spec.jsonBody);
    }
    return fetch(url, init);
  }

  private buildFormData(spec: OutboundRequest): FormData {
    const form = new FormData();
    for (const field of spec.formFields ?? []) {
      form.append(field.name, field.value);
    }
    for (const file of spec.formFiles ?? []) {
      const bytes = new Uint8Array(file.data);
      const blob = new Blob([bytes], { type: file.contentType || 'application/octet-stream' });
      form.append(file.name, blob, file.filename);
    }
    return form;
  }

  private async readBody(response: Response): Promise<unknown> {
    if (response.status === 204) return null;
    const raw = await response.text();
    if (!raw) return null;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  }

  private detectSca(response: Response, data: unknown, spec: OutboundRequest): ParsedSca | null {
    if (spec.skipSca) return null;
    const www = response.headers.get('WWW-Authenticate');
    const claim = www?.match(/claim=(\w+)/)?.[1];
    const body = data && typeof data === 'object' ? data as Record<string, unknown> : {};
    const otpChannel = typeof body.otp_channel === 'string' ? body.otp_channel : undefined;
    const operationId = typeof body.operation_id === 'string' ? body.operation_id : undefined;
    const sendTo = typeof body.send_to === 'string' ? body.send_to : undefined;

    if (response.status === 401 && www?.includes('SCA') && claim) {
      return {
        action: claim,
        operation_id: operationId,
        otp_channel: otpChannel,
        send_to: sendTo,
        status: 401,
      };
    }

    if (response.status === 429 && otpChannel) {
      const previous = [...this.pendingSca.values()].find((item) => item.path === spec.path);
      return {
        action: claim || previous?.action || 'resend',
        operation_id: operationId || previous?.serverOperationId,
        otp_channel: otpChannel,
        send_to: sendTo,
        status: 429,
      };
    }
    return null;
  }

  private rememberSca(spec: OutboundRequest, sca: ParsedSca): CoverflexSCARequiredError {
    const key = sca.operation_id || `claim:${sca.action}`;
    this.pendingSca.set(key, {
      key,
      action: sca.action,
      serverOperationId: sca.operation_id,
      method: spec.method,
      path: spec.path,
      query: spec.query,
      headers: spec.headers,
      jsonBody: spec.jsonBody,
      formFields: spec.formFields,
      formFiles: spec.formFiles,
      expiresAt: Date.now() + this.scaTtlMs,
    });
    this.prunePendingSca();

    const challenge: SCAChallenge = {
      operation_id: sca.operation_id || '',
      otp_channel: sca.otp_channel || '',
      send_to: sca.send_to || '',
      action: sca.action,
    };
    const error = new CoverflexSCARequiredError(
      sca.status === 429
        ? 'An SCA code is already pending. Submit it with coverflex_sca_submit_otp.'
        : 'Strong Customer Authentication required. Submit the code with coverflex_sca_submit_otp.',
      challenge
    );
    error.action = sca.action;
    error.method = spec.method;
    error.path = spec.path;
    error.httpStatus = sca.status;
    error.pendingKey = key;
    error.alreadyPending = sca.status === 429;
    return error;
  }

  private prunePendingSca(): void {
    const now = Date.now();
    for (const [key, pending] of this.pendingSca) {
      if (pending.expiresAt <= now) this.pendingSca.delete(key);
    }
  }

  getPendingOTP(): LoginResponse202 | null {
    return this.pendingOTP;
  }

  isAuthenticated(): boolean {
    return this.tokens !== null && this.tokens.token !== null;
  }
}
