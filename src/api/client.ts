import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { dirname, join } from 'path';
import { isDeepStrictEqual } from 'util';
import type { Dispatcher } from 'undici';
import { COVERFLEX_API_URL } from './origin.js';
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
  timeoutMs?: number;
  readOnly?: boolean;
  dispatcher?: Dispatcher;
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
  public code?: string;

  constructor(
    message: string,
    statusCode: number,
    response?: unknown,
    code?: string
  ) {
    super(message);
    this.name = 'CoverflexAPIError';
    this.statusCode = statusCode;
    this.response = response;
    this.code = code;
  }
}

export class CoverflexTransportError extends Error {
  constructor(
    readonly code: 'TIMEOUT' | 'NETWORK_ERROR' | 'WRITE_OUTCOME_UNKNOWN',
    readonly idempotencyKey?: string,
    readonly status?: number,
    readonly orderId?: string,
  ) {
    super(code === 'WRITE_OUTCOME_UNKNOWN'
      ? 'The write outcome is unknown. Check its status before attempting it again.'
      : code === 'TIMEOUT' ? 'The Coverflex request timed out.' : 'The Coverflex connection failed.');
    this.name = 'CoverflexTransportError';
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
  /** Known order to reconcile if a write loses its response. */
  recoveryOrderId?: string;
  /** Do not attach or store SCA state. Used for the authenticate call itself. */
  skipSca?: boolean;
}

interface PendingScaOperation {
  action: string;
  serverOperationId?: string;
  request: OutboundRequest;
  expiresAt: number;
  verifying: boolean;
}

interface ParsedSca {
  action: string;
  operation_id?: string;
  otp_channel?: string;
  send_to?: string;
  status: number;
}

type SessionRecovery = 'renewed' | 'logged_in' | 'otp_required' | 'failed';

export class CoverflexClient {
  private email: string;
  private password: string;
  private tokenFilePath: string;
  private baseUrl: string;
  private version: string;
  private channel: string;
  private language: string;
  private readonly timeoutMs: number;
  private readonly readOnly: boolean;
  private readonly dispatcher?: Dispatcher;
  private tokens: AuthTokens | null = null;
  private sessionLock = Promise.resolve();
  private sessionRecovery?: Promise<SessionRecovery>;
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
    this.baseUrl = config.baseUrl || COVERFLEX_API_URL;
    this.version = config.version || '1.920.1';
    this.channel = config.channel || 'web';
    this.language = config.language || 'en';
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.readOnly = config.readOnly ?? false;
    this.dispatcher = config.dispatcher;
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 1 || this.timeoutMs > 120_000) {
      throw new Error('The request timeout must be an integer from 1 to 120000 ms');
    }
  }

  initialize(): Promise<'success' | 'otp_required'> {
    return this.withSessionLock(() => this.initializeSession());
  }

  private withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.sessionLock.then(operation);
    this.sessionLock = result.then(() => undefined, () => undefined);
    return result;
  }

  private async initializeSession(): Promise<'success' | 'otp_required'> {
    if (this.pendingOTP) return 'otp_required';
    if (this.tokens?.token) return 'success';
    if (this.smsLoginConsumed) {
      throw new CoverflexAPIError(
        'session expired, OTP may be required. No new login was started, so no extra SMS was sent. Call coverflex_submit_otp with the latest code.',
        401,
        null,
        'SESSION_EXPIRED'
      );
    }
    await this.loadTokens();
    if (this.tokens?.token) return 'success';
    if (!this.tokens?.user_agent_token) this.smsLoginConsumed = true;
    return this.login();
  }

  private async loadTokens(): Promise<void> {
    try {
      const data = await fs.readFile(this.tokenFilePath, 'utf-8');
      const saved = JSON.parse(data) as Partial<AuthTokens> & { email?: string; baseUrl?: string } | null;
      if (saved?.email !== this.email || saved.baseUrl !== this.baseUrl) return;
      if (typeof saved.token !== 'string' || !saved.token || typeof saved.refresh_token !== 'string' || !saved.refresh_token) return;
      this.tokens = {
        token: saved.token,
        refresh_token: saved.refresh_token,
        user_agent_token: typeof saved.user_agent_token === 'string' ? saved.user_agent_token : undefined,
      };
    } catch {
      // Keep whatever is already in memory. A missing file is not a logout.
    }
  }

  private async saveTokens(tokens: AuthTokens): Promise<void> {
    this.tokens = tokens;
    const dir = dirname(this.tokenFilePath);
    await fs.mkdir(dir, { recursive: true });
    const tempPath = join(dir, `.coverflex-${randomUUID()}-tokens.json`);
    try {
      const saved = { ...tokens, email: this.email, baseUrl: this.baseUrl };
      await fs.writeFile(tempPath, JSON.stringify(saved, null, 2), { mode: 0o600, flag: 'wx' });
      await fs.rename(tempPath, this.tokenFilePath);
    } finally {
      await fs.unlink(tempPath).catch(() => undefined);
    }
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

    const { response, data: body } = await this.fetchBody(`${this.baseUrl}/employee/sessions`, {
      method: 'POST',
      headers: this.getHeaders(false),
      body: JSON.stringify(payload),
    });

    if (response.status === 201) {
      const parsed = this.parseSessionTokens(body);
      if (!parsed) {
        throw new CoverflexAPIError(
          'Login succeeded but the token body could not be parsed',
          response.status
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
      response.status
    );
  }

  submitOTP(otp: string, trustDevice = !this.readOnly): Promise<boolean> {
    return this.withSessionLock(() => this.verifyLoginOtp(otp, trustDevice));
  }

  private async verifyLoginOtp(otp: string, trustDevice: boolean): Promise<boolean> {
    if (!this.tokens) await this.loadTokens();
    const payload = {
      email: this.email,
      password: this.password,
      otp,
    };

    const { response, data: body } = await this.fetchBody(`${this.baseUrl}/employee/sessions`, {
      method: 'POST',
      headers: this.getHeaders(false),
      body: JSON.stringify(payload),
    });

    if (response.status === 201) {
      const parsed = this.parseSessionTokens(body);
      if (!parsed) {
        throw new CoverflexAPIError(
          'OTP submission failed with status 201',
          201
        );
      }
      await this.applySession(parsed.token, parsed.refresh_token);
      this.pendingOTP = null;
      if (trustDevice) await this.trustUserAgent();
      return trustDevice;
    }

    throw new CoverflexAPIError(
      `OTP submission failed with status ${response.status}`,
      response.status
    );
  }

  async trustUserAgent(): Promise<void> {
    if (this.readOnly) throw new CoverflexAPIError('Device trust is disabled in read-only validation.', 403, undefined, 'WRITE_DISABLED');
    const session = this.tokens;
    if (!session?.token) {
      throw new Error('Not authenticated. Call login() first.');
    }

    const { response, data: body } = await this.fetchBody(
      `${this.baseUrl}/employee/sessions/trust-user-agent`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({}),
      }
    );

    if (response.status === 201) {
      const data = body as Partial<TrustUserAgentResponse> | null;
      if (typeof data?.user_agent_token !== 'string' || !data.user_agent_token) {
        throw new CoverflexAPIError('Trust user agent did not return a device token', 201);
      }
      await this.saveTokens({
        token: this.firstString(data.token) ?? session.token,
        refresh_token: this.firstString(data.refresh_token) ?? session.refresh_token,
        user_agent_token: data.user_agent_token,
      });
      return;
    }

    throw new CoverflexAPIError(
      `Trust user agent failed with status ${response.status}`,
      response.status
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
    const { response, data: body } = await this.fetchBody(`${this.baseUrl}/employee/sessions/renew`, {
      method: 'POST',
      headers: {
        ...this.getHeaders(false),
        Authorization: `Bearer ${this.tokens.refresh_token}`,
      },
      body: null,
    });
    if (response.status < 200 || response.status >= 300) return false;
    const parsed = this.parseSessionTokens(body);
    if (!parsed) return false;
    await this.applySession(parsed.token, parsed.refresh_token);
    return true;
  }

  /** Explicit session check for the operator's live validation runner. */
  renewSession(): Promise<boolean> {
    return this.withSessionLock(() => this.tryRenew());
  }

  /**
   * Renew, then a trusted-device login. The trusted login sends no SMS when it
   * returns 201. A 202 is the SMS, and it counts against the one-SMS guard.
   */
  private recoverSession(previousTokens: AuthTokens | null): Promise<SessionRecovery> {
    this.sessionRecovery ??= this.withSessionLock<SessionRecovery>(async () => {
      if (this.pendingOTP) return 'otp_required';
      if (this.tokens !== previousTokens && this.tokens?.token) return 'renewed';
      if (await this.tryRenew()) return 'renewed';
      if (!this.tokens?.user_agent_token || this.smsLoginConsumed) return 'failed';
      const result = await this.login();
      return result === 'otp_required' ? 'otp_required' : 'logged_in';
    }).finally(() => {
      this.sessionRecovery = undefined;
    });
    return this.sessionRecovery;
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
    const writesData = !['GET', 'HEAD', 'OPTIONS'].includes(spec.method) &&
      !(spec.skipSca && spec.method === 'POST' && spec.path === '/employee/sca/authenticate');
    if (this.readOnly && writesData) {
      throw new CoverflexAPIError('Business writes are disabled in read-only validation.', 403, undefined, 'WRITE_DISABLED');
    }
    const auth = await this.initialize();
    if (auth === 'otp_required' || !this.tokens?.token) throw this.otpError();

    let renewedThisCall = false;
    if (!retried && this.accessTokenExpiringSoon()) {
      const recovered = await this.recoverSession(this.tokens);
      if (recovered === 'otp_required' || !this.tokens?.token) throw this.otpError();
      renewedThisCall = recovered === 'renewed' || recovered === 'logged_in';
    }

    const requestTokens = this.tokens;
    const { response, data } = await this.executeFetch(spec, writesData);
    const sca = this.detectSca(response, data, spec.skipSca);
    if (sca) {
      throw this.rememberSca(spec, sca);
    }

    if (response.status === 401 && !retried && !renewedThisCall) {
      const recovered = await this.recoverSession(requestTokens);
      if (recovered === 'otp_required') throw this.otpError();
      if (recovered === 'renewed' || recovered === 'logged_in') {
        return this.call<T>(spec, true);
      }
      const rendered = data === null || data === undefined ? '' : ` ${JSON.stringify(data)}`;
      throw new CoverflexAPIError(
        `session expired, OTP may be required. Request failed: ${spec.method} ${spec.path} (401)${rendered}`,
        401,
        data,
        'SESSION_EXPIRED'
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
    if (!operationKey && this.pendingSca.size > 1) {
      throw new Error('operation_id is required when more than one SCA challenge is pending');
    }
    const key = operationKey ?? this.pendingSca.keys().next().value;
    if (!key) throw new Error('No pending SCA operation. It may have expired.');
    const pending = this.pendingSca.get(key);
    if (!pending) {
      throw new Error('No pending SCA operation for that id. It may have expired.');
    }
    if (pending.verifying) {
      throw new Error('This SCA operation is already being verified.');
    }

    const authBody: Record<string, string> = {
      action: pending.action,
      otp,
    };
    if (pending.serverOperationId) {
      authBody.operation_id = pending.serverOperationId;
    }

    pending.verifying = true;
    let verified: { token?: string };
    try {
      verified = await this.call({
        method: 'POST',
        path: '/employee/sca/authenticate',
        jsonBody: authBody,
        skipSca: true,
      });
    } catch (error) {
      if (error instanceof CoverflexAPIError) {
        throw new CoverflexAPIError(`SCA verification failed with status ${error.statusCode}`, error.statusCode);
      }
      throw error;
    } finally {
      pending.verifying = false;
    }

    if (typeof verified?.token !== 'string' || !verified.token) {
      throw new Error('SCA authenticate did not return a token');
    }
    if (pending.request.method === 'GET') this.scaTokens.set(pending.request.path, verified.token);
    this.pendingSca.delete(key);
    return this.call({ ...pending.request, scaToken: verified.token });
  }

  async get<T>(path: string, query?: OutboundRequest['query']): Promise<T> {
    return this.call<T>({ method: 'GET', path, query });
  }

  private async executeFetch(spec: OutboundRequest, writesData: boolean): Promise<{ response: Response; data: unknown }> {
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
    if (spec.method === 'GET' && !spec.scaToken && !spec.skipSca) {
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
    return this.fetchBody(url, init, writesData ? { orderId: spec.recoveryOrderId } : undefined);
  }

  private async fetchBody(
    url: string | URL,
    init: RequestInit,
    write?: { orderId?: string },
  ): Promise<{ response: Response; data: unknown }> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    const idempotencyKey = new Headers(init.headers).get('Idempotency-Key') ?? undefined;
    let response: Response;
    let data: unknown;
    try {
      // A redirect can resend an approved request or its credentials to another URL.
      const request: RequestInit = { ...init, signal, redirect: 'error' };
      // Node's bundled undici and the standalone package use distinct types for the same dispatcher protocol.
      if (this.dispatcher) request.dispatcher = this.dispatcher as unknown as RequestInit['dispatcher'];
      response = await fetch(url, request);
      data = await this.readBody(response);
    } catch {
      throw new CoverflexTransportError(
        write ? 'WRITE_OUTCOME_UNKNOWN' : signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
        idempotencyKey,
        undefined,
        write?.orderId,
      );
    }
    if (write && (response.status === 408 || response.status >= 500)) {
      throw new CoverflexTransportError('WRITE_OUTCOME_UNKNOWN', idempotencyKey, response.status, write.orderId);
    }
    return { response, data };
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

  private detectSca(response: Response, data: unknown, skipSca?: boolean): ParsedSca | null {
    if (skipSca) return null;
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
      return {
        action: claim || '',
        operation_id: operationId,
        otp_channel: otpChannel,
        send_to: sendTo,
        status: 429,
      };
    }
    return null;
  }

  private rememberSca(spec: OutboundRequest, sca: ParsedSca): CoverflexSCARequiredError {
    this.prunePendingSca();
    let key: string | undefined = sca.operation_id || `claim:${sca.action}`;
    if (sca.status === 429 && !sca.operation_id) {
      const matches = [...this.pendingSca].filter(([, pending]) =>
        (!sca.action || sca.action === pending.action) && this.sameScaRequest(pending.request, spec));
      key = matches.length === 1 ? matches[0][0] : undefined;
    }
    const existing = key ? this.pendingSca.get(key) : undefined;
    if (existing && ((sca.action && sca.action !== existing.action) || !this.sameScaRequest(existing.request, spec))) {
      throw new CoverflexAPIError('The SCA challenge belongs to a different request. Finish that request before trying again.', sca.status);
    }
    if (!key || (!existing && sca.status === 429)) {
      throw new CoverflexAPIError(
        'Coverflex reports a pending SCA code but it could not be matched to a request. Wait for it to expire and try again.',
        429
      );
    }

    const pending = existing ?? {
      action: sca.action,
      serverOperationId: sca.operation_id,
      request: spec,
      expiresAt: Date.now() + this.scaTtlMs,
      verifying: false,
    };
    if (sca.status === 401) pending.expiresAt = Date.now() + this.scaTtlMs;
    this.pendingSca.set(key, pending);

    const challenge: SCAChallenge = {
      operation_id: pending.serverOperationId || '',
      otp_channel: sca.otp_channel || '',
      send_to: sca.send_to || '',
      action: pending.action,
    };
    const error = new CoverflexSCARequiredError(
      sca.status === 429
        ? 'An SCA code is already pending. Submit it with coverflex_sca_submit_otp.'
        : 'Strong Customer Authentication required. Submit the code with coverflex_sca_submit_otp.',
      challenge
    );
    error.method = spec.method;
    error.path = spec.path;
    error.httpStatus = sca.status;
    error.pendingKey = key;
    error.alreadyPending = sca.status === 429;
    return error;
  }

  private sameScaRequest(left: OutboundRequest, right: OutboundRequest): boolean {
    const payload = ({ method, path, query, jsonBody, formFields, formFiles, headers }: OutboundRequest) => ({
      method, path, query, jsonBody, formFields, formFiles,
      // A resend gets a new generated key. Replay always keeps the original.
      headers: Object.fromEntries(Object.entries(headers ?? {}).filter(([key]) => key.toLowerCase() !== 'idempotency-key')),
    });
    return isDeepStrictEqual(payload(left), payload(right));
  }

  private prunePendingSca(): void {
    const now = Date.now();
    for (const [key, pending] of this.pendingSca) {
      if (!pending.verifying && pending.expiresAt <= now) this.pendingSca.delete(key);
    }
  }

  getPendingOTP(): LoginResponse202 | null {
    return this.pendingOTP;
  }

  isAuthenticated(): boolean {
    return this.tokens !== null && this.tokens.token !== null;
  }
}
