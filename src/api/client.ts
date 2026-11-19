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

  constructor(
    message: string,
    scaChallenge: SCAChallenge
  ) {
    super(message);
    this.name = 'CoverflexSCARequiredError';
    this.scaChallenge = scaChallenge;
  }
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

  constructor(config: CoverflexClientConfig) {
    this.email = config.email;
    this.password = config.password;
    this.tokenFilePath = config.tokenFilePath || '.coverflex-tokens.json';
    this.baseUrl = config.baseUrl || 'https://menhir-api.coverflex.com/api';
    this.version = config.version || '1.920.1';
    this.channel = config.channel || 'web';
    this.language = config.language || 'en';
  }

  async initialize(): Promise<void> {
    await this.loadTokens();
    if (!this.tokens) {
      await this.login();
    }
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
      headers['x-coverflex-sca-token'] = scaToken;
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
    if (!this.pendingOTP) {
      throw new Error('No pending OTP. Call login() first.');
    }

    const payload = {
      email: this.email,
      password: this.password,
      otp,
      otp_channel: this.pendingOTP.otp_channel,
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
      return;
    }

    throw new CoverflexAPIError(
      `OTP submission failed with status ${response.status}`,
      response.status,
      await response.text()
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
        ...this.tokens!,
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
      throw new Error('No refresh token available');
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

    this.tokens = null;
    await this.login();
  }

  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    scaToken?: string
  ): Promise<T> {
    if (!this.tokens?.token) {
      await this.initialize();
    }

    const url = `${this.baseUrl}${path}`;
    const options: RequestInit = {
      method,
      headers: this.getHeaders(true, scaToken),
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    let response = await fetch(url, options);

    if (response.status === 401) {
      const wwwAuth = response.headers.get('WWW-Authenticate');
      if (wwwAuth?.includes('SCA')) {
        const bodyText = await response.text();
        let scaData: SCAChallenge;
        try {
          scaData = JSON.parse(bodyText);
        } catch {
          throw new CoverflexSCARequiredError(
            'SCA required but could not parse challenge',
            { operation_id: '', otp_channel: '', send_to: '' }
          );
        }
        throw new CoverflexSCARequiredError(
          'Strong Customer Authentication required. Phase 1 does not support SCA operations.',
          scaData
        );
      }

      await this.refreshToken();
      const retryOptions: RequestInit = {
        method,
        headers: this.getHeaders(true, scaToken),
      };
      if (body) {
        retryOptions.body = JSON.stringify(body);
      }
      response = await fetch(url, retryOptions);
    }

    if (!response.ok) {
      throw new CoverflexAPIError(
        `Request failed: ${method} ${path}`,
        response.status,
        await response.text()
      );
    }

    return response.json() as Promise<T>;
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  getPendingOTP(): LoginResponse202 | null {
    return this.pendingOTP;
  }

  isAuthenticated(): boolean {
    return this.tokens !== null && this.tokens.token !== null;
  }
}
