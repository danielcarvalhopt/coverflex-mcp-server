import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { CoverflexClient } from '../src/api/client.js';
import { CoverflexAPI } from '../src/api/endpoints.js';
import { tmpdir } from 'os';
import { join } from 'path';

const BASE_URL = 'https://menhir-api.coverflex.com/api';

const server = setupServer(
  http.post(`${BASE_URL}/employee/sessions`, () => {
    return HttpResponse.json(
      { token: 'test_token', refresh_token: 'test_refresh' },
      { status: 201 }
    );
  })
);

describe('CoverflexAPI', () => {
  let client: CoverflexClient;
  let api: CoverflexAPI;

  beforeEach(async () => {
    server.listen({ onUnhandledRequest: 'error' });
    const tokenFilePath = join(tmpdir(), `test-api-${Date.now()}.json`);
    client = new CoverflexClient({
      email: 'test@example.com',
      password: 'password123',
      tokenFilePath,
    });
    await client.initialize();
    api = new CoverflexAPI(client);
  });

  afterEach(() => {
    server.resetHandlers();
    server.close();
  });

  describe('Cards', () => {
    it('should get all cards', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/cards`, () => {
          return HttpResponse.json([
            {
              id: 'card_1',
              status: 'active',
              type: 'meal',
              last_four_digits: '1234',
            },
          ]);
        })
      );

      const cards = await api.getCards();
      expect(cards).toHaveLength(1);
      expect(cards[0].id).toBe('card_1');
      expect(cards[0].status).toBe('active');
    });

    it('should get card by id', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/card/:id`, ({ params }) => {
          return HttpResponse.json({
            id: params.id,
            status: 'active',
            type: 'meal',
          });
        })
      );

      const card = await api.getCard('card_123');
      expect(card.id).toBe('card_123');
    });
  });

  describe('Pockets', () => {
    it('should get all pockets', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/pockets`, () => {
          return HttpResponse.json([
            {
              id: 'pocket_1',
              name: 'Meal',
              balance: 150.5,
              currency: 'EUR',
              type: 'meal',
            },
            {
              id: 'pocket_2',
              name: 'Transport',
              balance: 50.0,
              currency: 'EUR',
              type: 'transport',
            },
          ]);
        })
      );

      const pockets = await api.getPockets();
      expect(pockets).toHaveLength(2);
      expect(pockets[0].name).toBe('Meal');
      expect(pockets[0].balance).toBe(150.5);
    });
  });

  describe('Movements', () => {
    it('should get movements with filters', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/movements`, ({ request }) => {
          const url = new URL(request.url);
          expect(url.searchParams.get('from_date')).toBe('2024-01-01');
          expect(url.searchParams.get('to_date')).toBe('2024-01-31');
          expect(url.searchParams.get('limit')).toBe('10');

          return HttpResponse.json([
            {
              id: 'mov_1',
              amount: -12.5,
              currency: 'EUR',
              description: 'Restaurant XYZ',
              date: '2024-01-15',
              type: 'purchase',
              status: 'completed',
            },
          ]);
        })
      );

      const movements = await api.getMovements({
        from_date: '2024-01-01',
        to_date: '2024-01-31',
        limit: 10,
      });

      expect(movements).toHaveLength(1);
      expect(movements[0].description).toBe('Restaurant XYZ');
    });
  });

  describe('Operations', () => {
    it('should get operations v1', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/operations`, () => {
          return HttpResponse.json([
            {
              id: 'op_1',
              amount: 50.0,
              currency: 'EUR',
              description: 'Salary payment',
              date: '2024-01-01',
              type: 'credit',
              status: 'completed',
            },
          ]);
        })
      );

      const operations = await api.getOperationsV1();
      expect(operations).toHaveLength(1);
      expect(operations[0].type).toBe('credit');
    });

    it('should get operations v2', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/v2/operations`, ({ request }) => {
          const url = new URL(request.url);
          expect(url.searchParams.get('pocket_id')).toBe('pocket_meal');

          return HttpResponse.json([
            {
              id: 'op_2',
              amount: -15.0,
              currency: 'EUR',
              description: 'Lunch',
              date: '2024-01-15',
              type: 'debit',
              status: 'completed',
              merchant: 'Restaurant ABC',
            },
          ]);
        })
      );

      const operations = await api.getOperationsV2({ pocket_id: 'pocket_meal' });
      expect(operations).toHaveLength(1);
      expect(operations[0].merchant).toBe('Restaurant ABC');
    });
  });

  describe('Benefits', () => {
    it('should get all benefits', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/benefits`, () => {
          return HttpResponse.json([
            {
              id: 'benefit_1',
              name: 'Health Insurance',
              type: 'insurance',
              status: 'active',
            },
            {
              id: 'benefit_2',
              name: 'Meal Allowance',
              type: 'meal',
              status: 'active',
              balance: 200,
              currency: 'EUR',
            },
          ]);
        })
      );

      const benefits = await api.getBenefits();
      expect(benefits).toHaveLength(2);
      expect(benefits[1].balance).toBe(200);
    });

    it('should get benefit details', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/benefits/:id/details`, ({ params }) => {
          return HttpResponse.json({
            benefit_id: params.id,
            details: { coverage: 'full', provider: 'XYZ Insurance' },
          });
        })
      );

      const details = await api.getBenefitDetails('benefit_123');
      expect(details).toHaveProperty('benefit_id');
    });
  });

  describe('Profile & Company', () => {
    it('should get profile', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/profile`, () => {
          return HttpResponse.json({
            id: 'user_1',
            email: 'test@example.com',
            first_name: 'John',
            last_name: 'Doe',
            phone: '+351912345678',
          });
        })
      );

      const profile = await api.getProfile();
      expect(profile.email).toBe('test@example.com');
      expect(profile.first_name).toBe('John');
    });

    it('should get company', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/company`, () => {
          return HttpResponse.json({
            id: 'company_1',
            name: 'ACME Corp',
            tax_number: '123456789',
          });
        })
      );

      const company = await api.getCompany();
      expect(company.name).toBe('ACME Corp');
    });

    it('should get compensation', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/compensation`, () => {
          return HttpResponse.json({
            gross_salary: 3000,
            net_salary: 2200,
            currency: 'EUR',
            benefits: { meal: 150, transport: 50 },
          });
        })
      );

      const compensation = await api.getCompensation();
      expect(compensation.gross_salary).toBe(3000);
      expect(compensation.currency).toBe('EUR');
    });
  });

  describe('Reimbursements', () => {
    it('should get reimbursements with status filter', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/reimbursements`, ({ request }) => {
          const url = new URL(request.url);
          expect(url.searchParams.get('status')).toBe('pending');

          return HttpResponse.json([
            {
              id: 'reimb_1',
              amount: 25.5,
              currency: 'EUR',
              status: 'pending',
              description: 'Taxi fare',
              date: '2024-01-15',
            },
          ]);
        })
      );

      const reimbursements = await api.getReimbursements({ status: 'pending' });
      expect(reimbursements).toHaveLength(1);
      expect(reimbursements[0].status).toBe('pending');
    });
  });

  describe('Documents', () => {
    it('should get documents with type filter', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/documents`, ({ request }) => {
          const url = new URL(request.url);
          expect(url.searchParams.get('type')).toBe('payslip');

          return HttpResponse.json([
            {
              id: 'doc_1',
              name: 'Payslip January 2024',
              type: 'payslip',
              date: '2024-01-31',
            },
          ]);
        })
      );

      const documents = await api.getDocuments({ type: 'payslip' });
      expect(documents).toHaveLength(1);
      expect(documents[0].type).toBe('payslip');
    });
  });

  describe('Generic GET', () => {
    it('should allow generic GET to /employee/* paths', async () => {
      server.use(
        http.get(`${BASE_URL}/employee/custom/endpoint`, () => {
          return HttpResponse.json({ custom: 'data' });
        })
      );

      const result = await api.genericGet<{ custom: string }>(
        '/employee/custom/endpoint'
      );
      expect(result.custom).toBe('data');
    });

    it('should reject non-/employee/ paths', async () => {
      await expect(api.genericGet('/business/data')).rejects.toThrow(
        'Path must start with /employee/'
      );
    });
  });
});
