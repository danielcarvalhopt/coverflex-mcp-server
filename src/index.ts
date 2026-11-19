#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { CoverflexClient } from './api/client.js';
import { CoverflexAPI } from './api/endpoints.js';
import * as schemas from './tools/schemas.js';

const server = new Server(
  {
    name: 'coverflex-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

const email = process.env.COVERFLEX_EMAIL;
const password = process.env.COVERFLEX_PASSWORD;
const tokenFilePath = process.env.COVERFLEX_TOKEN_FILE || '.coverflex-tokens.json';

if (!email || !password) {
  console.error('Error: COVERFLEX_EMAIL and COVERFLEX_PASSWORD must be set');
  process.exit(1);
}

const client = new CoverflexClient({
  email,
  password,
  tokenFilePath,
});

const api = new CoverflexAPI(client);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'coverflex_submit_otp',
        description:
          'Submit OTP code after login returns 202 (OTP required). Use when initial login requires SMS verification.',
        inputSchema: {
          type: 'object',
          properties: {
            otp: {
              type: 'string',
              description: 'The OTP code received via SMS',
            },
          },
          required: ['otp'],
        },
      },
      {
        name: 'coverflex_get_cards',
        description:
          'Get all payment cards. Returns card status, type, last 4 digits, expiry (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_card',
        description:
          'Get details of a specific card by ID (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            card_id: { type: 'string', description: 'The card ID' },
          },
          required: ['card_id'],
        },
      },
      {
        name: 'coverflex_get_card_status',
        description:
          'Get the current status of a card (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            card_id: { type: 'string', description: 'The card ID' },
          },
          required: ['card_id'],
        },
      },
      {
        name: 'coverflex_get_pockets',
        description:
          'Get all benefit pockets (balances by category: meal, transport, etc.) (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_pocket',
        description:
          'Get details of a specific pocket by ID (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            pocket_id: { type: 'string', description: 'The pocket ID' },
          },
          required: ['pocket_id'],
        },
      },
      {
        name: 'coverflex_get_movements',
        description:
          'Get meal card movements/transactions with optional date range and pagination (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            from_date: {
              type: 'string',
              description: 'Start date (YYYY-MM-DD)',
            },
            to_date: { type: 'string', description: 'End date (YYYY-MM-DD)' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_operations',
        description:
          'Get operations (transactions across pockets) with filters and pagination. Supports v1 and v2 API (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            from_date: {
              type: 'string',
              description: 'Start date (YYYY-MM-DD)',
            },
            to_date: { type: 'string', description: 'End date (YYYY-MM-DD)' },
            pocket_id: { type: 'string', description: 'Filter by pocket ID' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
            version: {
              type: 'string',
              enum: ['v1', 'v2'],
              description: 'API version (v1 or v2, default: v2)',
            },
          },
        },
      },
      {
        name: 'coverflex_get_operation',
        description:
          'Get details of a specific operation by ID (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            operation_id: { type: 'string', description: 'The operation ID' },
          },
          required: ['operation_id'],
        },
      },
      {
        name: 'coverflex_get_benefits',
        description:
          'Get all employee benefits (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_benefit',
        description:
          'Get details of a specific benefit by ID (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            benefit_id: { type: 'string', description: 'The benefit ID' },
          },
          required: ['benefit_id'],
        },
      },
      {
        name: 'coverflex_get_benefit_details',
        description:
          'Get detailed information for a benefit (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            benefit_id: { type: 'string', description: 'The benefit ID' },
          },
          required: ['benefit_id'],
        },
      },
      {
        name: 'coverflex_get_flex_plafond_summary',
        description:
          'Get flexible benefits plafond summary (total/used/available) (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_flex_plafond_periods',
        description:
          'Get flexible plafond periods (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_flex_plafond_breakdown',
        description:
          'Get flexible plafond breakdown for a specific period (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            period_id: { type: 'string', description: 'The period ID' },
          },
          required: ['period_id'],
        },
      },
      {
        name: 'coverflex_get_meal_settings',
        description:
          'Get meal benefit settings (daily/monthly limits) (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_meal_network',
        description:
          'Get meal card acceptance network (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_reimbursements',
        description:
          'Get reimbursement requests with optional status filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            status: { type: 'string', description: 'Filter by status' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_reimbursement',
        description:
          'Get details of a specific reimbursement (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            reimbursement_id: {
              type: 'string',
              description: 'The reimbursement ID',
            },
          },
          required: ['reimbursement_id'],
        },
      },
      {
        name: 'coverflex_get_orders',
        description:
          'Get marketplace orders with optional status filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            status: { type: 'string', description: 'Filter by status' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_order',
        description:
          'Get details of a specific order (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            order_id: { type: 'string', description: 'The order ID' },
          },
          required: ['order_id'],
        },
      },
      {
        name: 'coverflex_get_vouchers',
        description:
          'Get vouchers with optional status filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            status: { type: 'string', description: 'Filter by status' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_voucher',
        description:
          'Get details of a specific voucher (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            voucher_id: { type: 'string', description: 'The voucher ID' },
          },
          required: ['voucher_id'],
        },
      },
      {
        name: 'coverflex_get_insurance_policies',
        description:
          'Get all insurance policies (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_insurance_policy',
        description:
          'Get details of a specific insurance policy (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            policy_id: { type: 'string', description: 'The policy ID' },
          },
          required: ['policy_id'],
        },
      },
      {
        name: 'coverflex_get_insurance_dependants',
        description:
          'Get dependants for a specific insurance policy (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            policy_id: { type: 'string', description: 'The policy ID' },
          },
          required: ['policy_id'],
        },
      },
      {
        name: 'coverflex_get_savings',
        description:
          'Get all savings accounts (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_savings_account',
        description:
          'Get details of a specific savings account (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            account_id: {
              type: 'string',
              description: 'The savings account ID',
            },
          },
          required: ['account_id'],
        },
      },
      {
        name: 'coverflex_get_pension',
        description:
          'Get pension plan information (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_pension_account',
        description:
          'Get details of a specific pension account (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            account_id: {
              type: 'string',
              description: 'The pension account ID',
            },
          },
          required: ['account_id'],
        },
      },
      {
        name: 'coverflex_get_flexpay_info',
        description:
          'Get FlexPay (salary advance) information (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_marketplace',
        description:
          'Get marketplace overview (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_marketplace_categories',
        description:
          'Get marketplace categories (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_discounts',
        description:
          'Get available discounts with optional category filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            category: { type: 'string', description: 'Filter by category' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_discount',
        description:
          'Get details of a specific discount (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            discount_id: { type: 'string', description: 'The discount ID' },
          },
          required: ['discount_id'],
        },
      },
      {
        name: 'coverflex_get_profile',
        description:
          'Get employee profile information (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_family',
        description:
          'Get family members (dependants) (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_family_member',
        description:
          'Get details of a specific family member (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            member_id: { type: 'string', description: 'The family member ID' },
          },
          required: ['member_id'],
        },
      },
      {
        name: 'coverflex_get_company',
        description:
          'Get employer company information (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_compensation',
        description:
          'Get compensation details (salary, benefits) (VERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'coverflex_get_notifications',
        description:
          'Get notifications with optional read filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            read: { type: 'boolean', description: 'Filter by read status' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_notification',
        description:
          'Get details of a specific notification (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            notification_id: {
              type: 'string',
              description: 'The notification ID',
            },
          },
          required: ['notification_id'],
        },
      },
      {
        name: 'coverflex_get_documents',
        description:
          'Get documents (payslips, tax forms, etc.) with optional type filter and pagination (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', description: 'Filter by document type' },
            limit: {
              type: 'number',
              description: 'Maximum number of results',
            },
            offset: { type: 'number', description: 'Pagination offset' },
          },
        },
      },
      {
        name: 'coverflex_get_document',
        description:
          'Get details of a specific document (UNVERIFIED endpoint).',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: { type: 'string', description: 'The document ID' },
          },
          required: ['document_id'],
        },
      },
      {
        name: 'coverflex_get',
        description:
          'Generic read-only GET request to any /employee/* endpoint. Use for endpoints not covered by specific tools. Path must start with /employee/.',
        inputSchema: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'The API path to GET (must start with /employee/)',
            },
          },
          required: ['path'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    switch (name) {
      case 'coverflex_submit_otp': {
        const { otp } = schemas.SubmitOTPSchema.parse(args);
        await client.submitOTP(otp);
        return {
          content: [
            {
              type: 'text',
              text: 'OTP submitted successfully. Authentication complete.',
            },
          ],
        };
      }

      case 'coverflex_get_cards': {
        const cards = await api.getCards();
        return {
          content: [{ type: 'text', text: JSON.stringify(cards, null, 2) }],
        };
      }

      case 'coverflex_get_card': {
        const { card_id } = schemas.GetCardSchema.parse(args);
        const card = await api.getCard(card_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(card, null, 2) }],
        };
      }

      case 'coverflex_get_card_status': {
        const { card_id } = schemas.GetCardSchema.parse(args);
        const status = await api.getCardStatus(card_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(status, null, 2) }],
        };
      }

      case 'coverflex_get_pockets': {
        const pockets = await api.getPockets();
        return {
          content: [{ type: 'text', text: JSON.stringify(pockets, null, 2) }],
        };
      }

      case 'coverflex_get_pocket': {
        const { pocket_id } = schemas.GetPocketSchema.parse(args);
        const pocket = await api.getPocket(pocket_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(pocket, null, 2) }],
        };
      }

      case 'coverflex_get_movements': {
        const params = schemas.GetMovementsSchema.parse(args);
        const movements = await api.getMovements(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(movements, null, 2) },
          ],
        };
      }

      case 'coverflex_get_operations': {
        const params = schemas.GetOperationsSchema.parse(args);
        const version = params.version || 'v2';
        const operations =
          version === 'v1'
            ? await api.getOperationsV1(params)
            : await api.getOperationsV2(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(operations, null, 2) },
          ],
        };
      }

      case 'coverflex_get_operation': {
        const { operation_id } = schemas.GetOperationSchema.parse(args);
        const operation = await api.getOperation(operation_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(operation, null, 2) },
          ],
        };
      }

      case 'coverflex_get_benefits': {
        const benefits = await api.getBenefits();
        return {
          content: [
            { type: 'text', text: JSON.stringify(benefits, null, 2) },
          ],
        };
      }

      case 'coverflex_get_benefit': {
        const { benefit_id } = schemas.GetBenefitSchema.parse(args);
        const benefit = await api.getBenefit(benefit_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(benefit, null, 2) }],
        };
      }

      case 'coverflex_get_benefit_details': {
        const { benefit_id } = schemas.GetBenefitSchema.parse(args);
        const details = await api.getBenefitDetails(benefit_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(details, null, 2) }],
        };
      }

      case 'coverflex_get_flex_plafond_summary': {
        const summary = await api.getFlexPlafondSummary();
        return {
          content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
        };
      }

      case 'coverflex_get_flex_plafond_periods': {
        const periods = await api.getFlexPlafondPeriods();
        return {
          content: [{ type: 'text', text: JSON.stringify(periods, null, 2) }],
        };
      }

      case 'coverflex_get_flex_plafond_breakdown': {
        const { period_id } = schemas.GetFlexPlafondBreakdownSchema.parse(args);
        const breakdown = await api.getFlexPlafondBreakdown(period_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(breakdown, null, 2) },
          ],
        };
      }

      case 'coverflex_get_meal_settings': {
        const settings = await api.getMealSettings();
        return {
          content: [
            { type: 'text', text: JSON.stringify(settings, null, 2) },
          ],
        };
      }

      case 'coverflex_get_meal_network': {
        const network = await api.getMealNetwork();
        return {
          content: [{ type: 'text', text: JSON.stringify(network, null, 2) }],
        };
      }

      case 'coverflex_get_reimbursements': {
        const params = schemas.GetReimbursementsSchema.parse(args);
        const reimbursements = await api.getReimbursements(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(reimbursements, null, 2) },
          ],
        };
      }

      case 'coverflex_get_reimbursement': {
        const { reimbursement_id } = schemas.GetReimbursementSchema.parse(args);
        const reimbursement = await api.getReimbursement(reimbursement_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(reimbursement, null, 2) },
          ],
        };
      }

      case 'coverflex_get_orders': {
        const params = schemas.GetOrdersSchema.parse(args);
        const orders = await api.getOrders(params);
        return {
          content: [{ type: 'text', text: JSON.stringify(orders, null, 2) }],
        };
      }

      case 'coverflex_get_order': {
        const { order_id } = schemas.GetOrderSchema.parse(args);
        const order = await api.getOrder(order_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(order, null, 2) }],
        };
      }

      case 'coverflex_get_vouchers': {
        const params = schemas.GetVouchersSchema.parse(args);
        const vouchers = await api.getVouchers(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(vouchers, null, 2) },
          ],
        };
      }

      case 'coverflex_get_voucher': {
        const { voucher_id } = schemas.GetVoucherSchema.parse(args);
        const voucher = await api.getVoucher(voucher_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(voucher, null, 2) }],
        };
      }

      case 'coverflex_get_insurance_policies': {
        const policies = await api.getInsurancePolicies();
        return {
          content: [
            { type: 'text', text: JSON.stringify(policies, null, 2) },
          ],
        };
      }

      case 'coverflex_get_insurance_policy': {
        const { policy_id } = schemas.GetInsurancePolicySchema.parse(args);
        const policy = await api.getInsurancePolicy(policy_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(policy, null, 2) }],
        };
      }

      case 'coverflex_get_insurance_dependants': {
        const { policy_id } = schemas.GetInsuranceDependantsSchema.parse(args);
        const dependants = await api.getInsuranceDependants(policy_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(dependants, null, 2) },
          ],
        };
      }

      case 'coverflex_get_savings': {
        const savings = await api.getSavings();
        return {
          content: [{ type: 'text', text: JSON.stringify(savings, null, 2) }],
        };
      }

      case 'coverflex_get_savings_account': {
        const { account_id } = schemas.GetSavingsAccountSchema.parse(args);
        const account = await api.getSavingsAccount(account_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(account, null, 2) }],
        };
      }

      case 'coverflex_get_pension': {
        const pension = await api.getPension();
        return {
          content: [{ type: 'text', text: JSON.stringify(pension, null, 2) }],
        };
      }

      case 'coverflex_get_pension_account': {
        const { account_id } = schemas.GetPensionAccountSchema.parse(args);
        const account = await api.getPensionAccount(account_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(account, null, 2) }],
        };
      }

      case 'coverflex_get_flexpay_info': {
        const info = await api.getFlexPayInfo();
        return {
          content: [{ type: 'text', text: JSON.stringify(info, null, 2) }],
        };
      }

      case 'coverflex_get_marketplace': {
        const marketplace = await api.getMarketplace();
        return {
          content: [
            { type: 'text', text: JSON.stringify(marketplace, null, 2) },
          ],
        };
      }

      case 'coverflex_get_marketplace_categories': {
        const categories = await api.getMarketplaceCategories();
        return {
          content: [
            { type: 'text', text: JSON.stringify(categories, null, 2) },
          ],
        };
      }

      case 'coverflex_get_discounts': {
        const params = schemas.GetDiscountsSchema.parse(args);
        const discounts = await api.getDiscounts(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(discounts, null, 2) },
          ],
        };
      }

      case 'coverflex_get_discount': {
        const { discount_id } = schemas.GetDiscountSchema.parse(args);
        const discount = await api.getDiscount(discount_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(discount, null, 2) },
          ],
        };
      }

      case 'coverflex_get_profile': {
        const profile = await api.getProfile();
        return {
          content: [{ type: 'text', text: JSON.stringify(profile, null, 2) }],
        };
      }

      case 'coverflex_get_family': {
        const family = await api.getFamily();
        return {
          content: [{ type: 'text', text: JSON.stringify(family, null, 2) }],
        };
      }

      case 'coverflex_get_family_member': {
        const { member_id } = schemas.GetFamilyMemberSchema.parse(args);
        const member = await api.getFamilyMember(member_id);
        return {
          content: [{ type: 'text', text: JSON.stringify(member, null, 2) }],
        };
      }

      case 'coverflex_get_company': {
        const company = await api.getCompany();
        return {
          content: [{ type: 'text', text: JSON.stringify(company, null, 2) }],
        };
      }

      case 'coverflex_get_compensation': {
        const compensation = await api.getCompensation();
        return {
          content: [
            { type: 'text', text: JSON.stringify(compensation, null, 2) },
          ],
        };
      }

      case 'coverflex_get_notifications': {
        const params = schemas.GetNotificationsSchema.parse(args);
        const notifications = await api.getNotifications(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(notifications, null, 2) },
          ],
        };
      }

      case 'coverflex_get_notification': {
        const { notification_id } = schemas.GetNotificationSchema.parse(args);
        const notification = await api.getNotification(notification_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(notification, null, 2) },
          ],
        };
      }

      case 'coverflex_get_documents': {
        const params = schemas.GetDocumentsSchema.parse(args);
        const documents = await api.getDocuments(params);
        return {
          content: [
            { type: 'text', text: JSON.stringify(documents, null, 2) },
          ],
        };
      }

      case 'coverflex_get_document': {
        const { document_id } = schemas.GetDocumentSchema.parse(args);
        const document = await api.getDocument(document_id);
        return {
          content: [
            { type: 'text', text: JSON.stringify(document, null, 2) },
          ],
        };
      }

      case 'coverflex_get': {
        const { path } = schemas.GenericGetSchema.parse(args);
        const result = await api.genericGet(path);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      return {
        content: [{ type: 'text', text: `Error: ${error.message}` }],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: 'Unknown error occurred' }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Coverflex MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
