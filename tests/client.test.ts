import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { CoverflexClient, CoverflexSCARequiredError } from '../src/api/client.js';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const BASE_URL = 'https://menhir-api.coverflex.com/api';

const server = setupServer();

describe('CoverflexClient', () => {
  let client: CoverflexClient;
  let tokenFilePath: string;

  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'error' });
    tokenFilePath = join(tmpdir(), `test-tokens-${Date.now()}.json`);
    client = new CoverflexClient({
      email: 'test@example.com',
      password: 'password123',
      tokenFilePath,
    });
  });

  afterEach(async () => {
    server.resetHandlers();
    server.close();
    try {
      await fs.unlink(tokenFilePath);
    } catch {
      // Ignore if file doesn't exist
    }
  });

  describe('login', () => {
    it('should login successfully with 201 response', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
          const body = await request.json() as { email: string; password: string };
          expect(body.email).toBe('test@example.com');
          expect(body.password).toBe('password123');

          return HttpResponse.json(
            { token: 'access_token_123', refresh_token: 'refresh_token_456' },
            { status: 201 }
          );
        })
      );

      const result = await client.login();
      expect(result).toBe('success');
      expect(client.isAuthenticated()).toBe(true);

      const savedTokens = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
      expect(savedTokens.token).toBe('access_token_123');
      expect(savedTokens.refresh_token).toBe('refresh_token_456');
    });

    it('should require OTP with 202 response', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { otp_channel: 'sms', phone_last_digits: '1234' },
            { status: 202 }
          );
        })
      );

      const result = await client.login();
      expect(result).toBe('otp_required');
      expect(client.getPendingOTP()).toEqual({
        otp_channel: 'sms',
        phone_last_digits: '1234',
      });
    });

    it('should throw error on failed login', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.text('Invalid credentials', { status: 401 });
        })
      );

      await expect(client.login()).rejects.toThrow('Login failed with status 401');
    });
  });

  describe('submitOTP', () => {
    it('should submit OTP successfully after 202 login and trust the user agent', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
          const body = await request.json() as { otp?: string; otp_channel?: string };
          if (!body.otp) {
            return HttpResponse.json(
              { otp_channel: 'sms', phone_last_digits: '1234' },
              { status: 202 }
            );
          }
          expect(body.otp_channel).toBeUndefined();
          return HttpResponse.json(
            { token: 'access_token_otp', refresh_token: 'refresh_token_otp' },
            { status: 201 }
          );
        }),
        http.post(`${BASE_URL}/employee/sessions/trust-user-agent`, () => {
          return HttpResponse.json(
            {
              token: 'trusted_access',
              refresh_token: 'trusted_refresh',
              user_agent_token: 'ua_after_otp',
            },
            { status: 201 }
          );
        })
      );

      await client.login();
      await client.submitOTP('123456');

      expect(client.isAuthenticated()).toBe(true);
      expect(client.getPendingOTP()).toBeNull();
      const savedTokens = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
      expect(savedTokens.token).toBe('trusted_access');
      expect(savedTokens.refresh_token).toBe('trusted_refresh');
      expect(savedTokens.user_agent_token).toBe('ua_after_otp');
    });

    it('posts email, password, and otp without a prior login in this process', async () => {
      let body: Record<string, unknown> = {};
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
          body = await request.json() as Record<string, unknown>;
          return HttpResponse.json(
            { token: 'access_token_otp', refresh_token: 'refresh_token_otp' },
            { status: 201 }
          );
        }),
        http.post(`${BASE_URL}/employee/sessions/trust-user-agent`, () => {
          return HttpResponse.json(
            { token: 'trusted_access', refresh_token: 'trusted_refresh', user_agent_token: 'ua' },
            { status: 201 }
          );
        })
      );

      await client.submitOTP('654321');
      expect(body).toEqual({
        email: 'test@example.com',
        password: 'password123',
        otp: '654321',
      });
      expect(client.isAuthenticated()).toBe(true);
    });
  });

  describe('trustUserAgent', () => {
    it('should trust user agent and save token', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'access_token_123', refresh_token: 'refresh_token_456' },
            { status: 201 }
          );
        }),
        http.post(`${BASE_URL}/employee/sessions/trust-user-agent`, () => {
          return HttpResponse.json(
            { user_agent_token: 'ua_token_789' },
            { status: 201 }
          );
        })
      );

      await client.login();
      await client.trustUserAgent();

      const savedTokens = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
      expect(savedTokens.user_agent_token).toBe('ua_token_789');
      expect(savedTokens.token).toBe('access_token_123');
      expect(savedTokens.refresh_token).toBe('refresh_token_456');
    });

    it('replaces the session tokens when trust-user-agent returns a new pair', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'access_token_123', refresh_token: 'refresh_token_456' },
            { status: 201 }
          );
        }),
        http.post(`${BASE_URL}/employee/sessions/trust-user-agent`, () => {
          return HttpResponse.json(
            { token: 'rotated', refresh_token: 'rotated_refresh', user_agent_token: 'ua_token_789' },
            { status: 201 }
          );
        })
      );

      await client.login();
      await client.trustUserAgent();

      const savedTokens = JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'));
      expect(savedTokens).toEqual({
        email: 'test@example.com',
        baseUrl: BASE_URL,
        token: 'rotated',
        refresh_token: 'rotated_refresh',
        user_agent_token: 'ua_token_789',
      });
    });
  });

  describe('refreshToken', () => {
    it('should refresh access token on 401', async () => {
      let requestCount = 0;

      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'initial_token', refresh_token: 'refresh_token' },
            { status: 201 }
          );
        }),
        http.get(`${BASE_URL}/employee/pockets`, ({ request }) => {
          const authHeader = request.headers.get('Authorization');
          requestCount++;

          if (requestCount === 1) {
            return HttpResponse.json(
              { error: 'Unauthorized' },
              { status: 401 }
            );
          }

          expect(authHeader).toBe('Bearer refreshed_token');
          return HttpResponse.json([{ id: '1', name: 'Meal', balance: 100 }]);
        }),
        http.post(`${BASE_URL}/employee/sessions/renew`, ({ request }) => {
          const authHeader = request.headers.get('Authorization');
          expect(authHeader).toBe('Bearer refresh_token');
          return HttpResponse.json(
            { token: 'refreshed_token', refresh_token: 'new_refresh_token' },
            { status: 201 }
          );
        })
      );

      await client.login();
      const result = await client.get('/employee/pockets');

      expect(result).toEqual([{ id: '1', name: 'Meal', balance: 100 }]);
      expect(requestCount).toBe(2);
    });
  });

  describe('SCA detection', () => {
    it('should detect SCA requirement and throw appropriate error', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'access_token', refresh_token: 'refresh_token' },
            { status: 201 }
          );
        }),
        http.get(`${BASE_URL}/employee/some-sca-endpoint`, () => {
          return HttpResponse.json(
            {
              operation_id: 'op_123',
              otp_channel: 'sms',
              send_to: '+351******1234',
            },
            {
              status: 401,
              headers: {
                'WWW-Authenticate': 'SCA claim=operation_id',
              },
            }
          );
        })
      );

      await client.login();

      await expect(
        client.get('/employee/some-sca-endpoint')
      ).rejects.toThrow(CoverflexSCARequiredError);

      try {
        await client.get('/employee/some-sca-endpoint');
      } catch (error) {
        if (error instanceof CoverflexSCARequiredError) {
          expect(error.scaChallenge.operation_id).toBe('op_123');
          expect(error.scaChallenge.otp_channel).toBe('sms');
        }
      }
    });
  });

  describe('request headers', () => {
    it('should send correct headers', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'access_token', refresh_token: 'refresh_token' },
            { status: 201 }
          );
        }),
        http.get(`${BASE_URL}/employee/profile`, ({ request }) => {
          expect(request.headers.get('Content-Type')).toBe('application/json');
          expect(request.headers.get('x-coverflex-version')).toBe('1.920.1');
          expect(request.headers.get('x-coverflex-channel')).toBe('web');
          expect(request.headers.get('x-coverflex-language')).toBe('en');
          expect(request.headers.get('Authorization')).toBe('Bearer access_token');

          return HttpResponse.json({ id: '1', email: 'test@example.com' });
        })
      );

      await client.login();
      await client.get('/employee/profile');
    });
  });

  describe('token persistence', () => {
    it.each([
      ['unbound', {}],
      ['another email', { email: 'other@example.com', baseUrl: BASE_URL }],
      ['another API', { email: 'test@example.com', baseUrl: 'https://example.invalid/api' }],
    ])('starts a new login for tokens from %s', async (_label, owner) => {
      await fs.writeFile(tokenFilePath, JSON.stringify({
        ...owner,
        token: 'old_token',
        refresh_token: 'old_refresh',
        user_agent_token: 'old_device',
      }), { mode: 0o644 });

      server.use(
        http.post(`${BASE_URL}/employee/sessions`, async ({ request }) => {
          expect(await request.json()).toEqual({ email: 'test@example.com', password: 'password123' });
          return HttpResponse.json({ token: 'new_token', refresh_token: 'new_refresh' }, { status: 201 });
        }),
        http.get(`${BASE_URL}/employee/company`, ({ request }) => {
          expect(request.headers.get('Authorization')).toBe('Bearer new_token');
          return HttpResponse.json({ id: 'company' });
        }),
      );

      await expect(client.get('/employee/company')).resolves.toEqual({ id: 'company' });
      expect((await fs.stat(tokenFilePath)).mode & 0o777).toBe(0o600);
      expect(JSON.parse(await fs.readFile(tokenFilePath, 'utf-8'))).toEqual({
        email: 'test@example.com',
        baseUrl: BASE_URL,
        token: 'new_token',
        refresh_token: 'new_refresh',
      });
    });

    it('should load existing tokens from file', async () => {
      const tokens = {
        email: 'test@example.com',
        baseUrl: BASE_URL,
        token: 'saved_token',
        refresh_token: 'saved_refresh',
        user_agent_token: 'saved_ua',
      };

      await fs.writeFile(tokenFilePath, JSON.stringify(tokens));

      const newClient = new CoverflexClient({
        email: 'test@example.com',
        password: 'password123',
        tokenFilePath,
      });

      server.use(
        http.get(`${BASE_URL}/employee/company`, ({ request }) => {
          expect(request.headers.get('Authorization')).toBe('Bearer saved_token');
          return HttpResponse.json({ id: '1', name: 'Test Company' });
        })
      );

      await newClient.initialize();
      expect(newClient.isAuthenticated()).toBe(true);

      await newClient.get('/employee/company');
    });

    it('should set file permissions to 0600', async () => {
      server.use(
        http.post(`${BASE_URL}/employee/sessions`, () => {
          return HttpResponse.json(
            { token: 'access_token', refresh_token: 'refresh_token' },
            { status: 201 }
          );
        })
      );

      await client.login();

      const stats = await fs.stat(tokenFilePath);
      const mode = stats.mode & 0o777;
      expect(mode).toBe(0o600);
    });
  });
});
