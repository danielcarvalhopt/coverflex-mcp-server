import { promises as fs } from 'fs';
import { dirname } from 'path';
import type {
  AuthTokens,
  LoginResponse201,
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
  /** Automatic login runs at most once per process so a 202 cannot send a second SMS. */
  private automaticLoginStarted = false;
  private sessionExpired = false;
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
    if (this.automaticLoginStarted || this.sessionExpired) {
      throw new CoverflexAPIError(
        'session expired, OTP may be required. No new login was started, so no extra SMS was sent. Call coverflex_submit_otp with the latest code.',
        401,
        null
      );
    }
    this.automaticLoginStarted = true;
    return this.login();
  }

  private async loadTokens(): Promise<void> {
    try {
      const data = await fs.readFile(this.tokenFilePath, 'utf-8');
      this.tokens = JSON.parse(data);
    } catch {
      this.tokens = null;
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

    if (response.status === 201) {
      const data = await response.json() as LoginResponse201;
      await this.saveTokens({
        token: data.token,
        refresh_token: data.refresh_token,
        user_agent_token: this.tokens?.user_agent_token,
      });
      return 'success';
    }

    if (response.status === 202) {
      const data = await response.json() as LoginResponse202;
      this.pendingOTP = data;
      return 'otp_required';
    }

    throw new CoverflexAPIError(
      `Login failed with status ${response.status}`,
      response.status,
      await response.text()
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
      const data = await response.json() as LoginResponse201;
      await this.saveTokens({
        token: data.token,
        refresh_token: data.refresh_token,
        user_agent_token: this.tokens?.user_agent_token,
      });
      this.pendingOTP = null;
      this.sessionExpired = false;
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

  private async refreshToken(): Promise<void> {
    if (!this.tokens?.refresh_token) {
      this.sessionExpired = true;
      throw new CoverflexAPIError(
        'session expired, OTP may be required',
        401,
        { reason: 'no_refresh_token' }
      );
    }

    const response = await fetch(`${this.baseUrl}/employee/sessions/renew`, {
      method: 'POST',
      headers: {
        ...this.getHeaders(false),
        Authorization: `Bearer ${this.tokens.refresh_token}`,
      },
      body: JSON.stringify({}),
    });

    if (response.status === 201) {
      const data = await response.json() as LoginResponse201;
      await this.saveTokens({
        token: data.token,
        refresh_token: data.refresh_token,
        user_agent_token: this.tokens!.user_agent_token,
      });
      return;
    }

    const failure = await this.readBody(response);
    this.sessionExpired = true;
    throw new CoverflexAPIError(
      'session expired, OTP may be required',
      response.status,
      failure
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
    if (!this.tokens?.token) {
      const auth = await this.initialize();
      if (auth === 'otp_required' || !this.tokens?.token) {
        throw new CoverflexOTPRequiredError(
          this.pendingOTP?.otp_channel || '',
          this.pendingOTP?.phone_last_digits || ''
        );
      }
    }
    if (this.sessionExpired && !retried) {
      throw new CoverflexAPIError(
        'session expired, OTP may be required',
        401,
        null
      );
    }

    const response = await this.executeFetch(spec);
    const data = await this.readBody(response);
    const sca = this.detectSca(response, data, spec);
    if (sca) {
      throw this.rememberSca(spec, sca);
    }

    if (response.status === 401 && !retried && this.tokens?.refresh_token && !this.sessionExpired) {
      await this.refreshToken();
      return this.call<T>(spec, true);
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
