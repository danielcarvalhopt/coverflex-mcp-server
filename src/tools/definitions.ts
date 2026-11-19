export const TOOL_DEFINITIONS = [
  {
    name: 'coverflex_submit_otp',
    description: 'Submit OTP code after login returns 202 (OTP required). Use when initial login requires SMS verification.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        otp: { type: 'string', description: 'The OTP code received via SMS' },
      },
      required: ['otp'],
    },
  },
  
  // Profile endpoints
  {
    name: 'coverflex_get_profile',
    description: 'Get employee profile information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_profile_address',
    description: 'Get employee address information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_profile_fiscal',
    description: 'Get employee fiscal information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_profile_fiscal_profile',
    description: 'Get employee fiscal profile details (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_profile_phone',
    description: 'Get employee phone information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_profile_email',
    description: 'Get employee email information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Company endpoints
  {
    name: 'coverflex_get_company',
    description: 'Get employer company information (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_compensation',
    description: 'Get compensation details (salary, benefits) (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_compensation_history',
    description: 'Get compensation history over time (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Family endpoints
  {
    name: 'coverflex_get_family',
    description: 'Get family members (dependants) (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_family_member',
    description: 'Get details of a specific family member (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        member_id: { type: 'string', description: 'The family member ID' },
      },
      required: ['member_id'],
    },
  },

  // Card endpoints
  {
    name: 'coverflex_get_cards',
    description: 'Get all payment cards. Returns card status, type, last 4 digits, expiry (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_card',
    description: 'Get details of a specific card by ID (VERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        card_id: { type: 'string', description: 'The card ID' },
      },
      required: ['card_id'],
    },
  },
  {
    name: 'coverflex_get_card_status',
    description: 'Get the current status of a card (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        card_id: { type: 'string', description: 'The card ID' },
      },
      required: ['card_id'],
    },
  },
  {
    name: 'coverflex_get_card_limits',
    description: 'Get spending limits for a card (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        card_id: { type: 'string', description: 'The card ID' },
      },
      required: ['card_id'],
    },
  },
  {
    name: 'coverflex_get_cards_external',
    description: 'Get external payment cards linked to Coverflex (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_card_external',
    description: 'Get details of a specific external card (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        card_id: { type: 'string', description: 'The external card ID' },
      },
      required: ['card_id'],
    },
  },

  // Pocket endpoints
  {
    name: 'coverflex_get_pockets',
    description: 'Get all benefit pockets (balances by category: meal, transport, etc.) (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_pocket',
    description: 'Get details of a specific pocket by ID (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        pocket_id: { type: 'string', description: 'The pocket ID' },
      },
      required: ['pocket_id'],
    },
  },
  {
    name: 'coverflex_get_pocket_balance',
    description: 'Get current balance of a specific pocket (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        pocket_id: { type: 'string', description: 'The pocket ID' },
      },
      required: ['pocket_id'],
    },
  },
  {
    name: 'coverflex_get_pocket_history',
    description: 'Get transaction history for a specific pocket (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        pocket_id: { type: 'string', description: 'The pocket ID' },
      },
      required: ['pocket_id'],
    },
  },

  // Transaction endpoints
  {
    name: 'coverflex_get_movements',
    description: 'Get meal card movements/transactions with optional date range and pagination (VERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        from_date: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
        to_date: { type: 'string', description: 'End date (YYYY-MM-DD)' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_movement',
    description: 'Get details of a specific movement by ID (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        movement_id: { type: 'string', description: 'The movement ID' },
      },
      required: ['movement_id'],
    },
  },
  {
    name: 'coverflex_get_operations',
    description: 'Get operations (transactions across pockets) with filters and pagination. Supports v1 and v2 API (VERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        from_date: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
        to_date: { type: 'string', description: 'End date (YYYY-MM-DD)' },
        pocket_id: { type: 'string', description: 'Filter by pocket ID' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
        version: { type: 'string', enum: ['v1', 'v2'], description: 'API version (v1 or v2, default: v2)' },
      },
    },
  },
  {
    name: 'coverflex_get_operation',
    description: 'Get details of a specific operation by ID (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        operation_id: { type: 'string', description: 'The operation ID' },
      },
      required: ['operation_id'],
    },
  },
  {
    name: 'coverflex_get_operation_v2',
    description: 'Get details of a specific operation using v2 API (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        operation_id: { type: 'string', description: 'The operation ID' },
      },
      required: ['operation_id'],
    },
  },

  // Benefit endpoints
  {
    name: 'coverflex_get_benefits',
    description: 'Get all employee benefits (VERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_benefit',
    description: 'Get details of a specific benefit by ID (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        benefit_id: { type: 'string', description: 'The benefit ID' },
      },
      required: ['benefit_id'],
    },
  },
  {
    name: 'coverflex_get_benefit_details',
    description: 'Get detailed information for a benefit (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        benefit_id: { type: 'string', description: 'The benefit ID' },
      },
      required: ['benefit_id'],
    },
  },
  {
    name: 'coverflex_get_benefits_v2',
    description: 'Get all benefits using v2 API (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_benefits_catalog',
    description: 'Get benefits catalog from v2 API (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_benefit_v2',
    description: 'Get benefit details using v2 API (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        benefit_id: { type: 'string', description: 'The benefit ID' },
      },
      required: ['benefit_id'],
    },
  },
  {
    name: 'coverflex_get_benefits_available',
    description: 'Get available benefits that can be enrolled (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Flexible plafond endpoints
  {
    name: 'coverflex_get_flex_plafond_summary',
    description: 'Get flexible benefits plafond summary (total/used/available) (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flex_plafond_periods',
    description: 'Get flexible plafond periods (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flex_plafond_period',
    description: 'Get details of a specific flex plafond period (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        period_id: { type: 'string', description: 'The period ID' },
      },
      required: ['period_id'],
    },
  },
  {
    name: 'coverflex_get_flex_plafond_breakdown',
    description: 'Get flexible plafond breakdown for a specific period (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        period_id: { type: 'string', description: 'The period ID' },
      },
      required: ['period_id'],
    },
  },
  {
    name: 'coverflex_get_flex_plafond_rollover',
    description: 'Get flexible plafond rollover information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flex_plafond_config',
    description: 'Get flexible plafond configuration (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Meal endpoints
  {
    name: 'coverflex_get_meal',
    description: 'Get meal benefit overview (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_settings',
    description: 'Get meal benefit settings (daily/monthly limits) (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_config',
    description: 'Get meal benefit configuration (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_credits',
    description: 'Get meal credits information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_balance',
    description: 'Get current meal balance (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_network',
    description: 'Get meal card acceptance network (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_charges',
    description: 'Get meal card charges history (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_loyalty_cards',
    description: 'Get linked meal loyalty cards (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_meal_loyalty_card',
    description: 'Get details of a specific meal loyalty card (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        card_id: { type: 'string', description: 'The loyalty card ID' },
      },
      required: ['card_id'],
    },
  },

  // Budget endpoints
  {
    name: 'coverflex_get_budgets',
    description: 'Get all budgets (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_budget',
    description: 'Get details of a specific budget (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        budget_id: { type: 'string', description: 'The budget ID' },
      },
      required: ['budget_id'],
    },
  },
  {
    name: 'coverflex_get_budgets_applications',
    description: 'Get budget applications (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_budgets_application',
    description: 'Get details of a specific budget application (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        application_id: { type: 'string', description: 'The application ID' },
      },
      required: ['application_id'],
    },
  },
  {
    name: 'coverflex_get_budgets_expenses',
    description: 'Get budget expenses (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_budgets_expense',
    description: 'Get details of a specific budget expense (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        expense_id: { type: 'string', description: 'The expense ID' },
      },
      required: ['expense_id'],
    },
  },

  // Reimbursement endpoints
  {
    name: 'coverflex_get_reimbursements',
    description: 'Get reimbursement requests with optional status filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        status: { type: 'string', description: 'Filter by status' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_reimbursement',
    description: 'Get details of a specific reimbursement (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        reimbursement_id: { type: 'string', description: 'The reimbursement ID' },
      },
      required: ['reimbursement_id'],
    },
  },
  {
    name: 'coverflex_get_reimbursement_categories',
    description: 'Get available reimbursement categories (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Order endpoints
  {
    name: 'coverflex_get_orders',
    description: 'Get marketplace orders with optional status filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        status: { type: 'string', description: 'Filter by status' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_order',
    description: 'Get details of a specific order (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        order_id: { type: 'string', description: 'The order ID' },
      },
      required: ['order_id'],
    },
  },
  {
    name: 'coverflex_get_orders_recurring',
    description: 'Get recurring orders (subscriptions) (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_order_recurring',
    description: 'Get details of a specific recurring order (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        order_id: { type: 'string', description: 'The recurring order ID' },
      },
      required: ['order_id'],
    },
  },

  // Voucher endpoints
  {
    name: 'coverflex_get_vouchers',
    description: 'Get vouchers with optional status filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        status: { type: 'string', description: 'Filter by status' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_voucher',
    description: 'Get details of a specific voucher (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        voucher_id: { type: 'string', description: 'The voucher ID' },
      },
      required: ['voucher_id'],
    },
  },
  {
    name: 'coverflex_get_vouchers_nursery',
    description: 'Get nursery vouchers (childcare) (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_voucher_nursery',
    description: 'Get details of a specific nursery voucher (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        voucher_id: { type: 'string', description: 'The nursery voucher ID' },
      },
      required: ['voucher_id'],
    },
  },
  {
    name: 'coverflex_get_vouchers_education',
    description: 'Get education vouchers (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_voucher_education',
    description: 'Get details of a specific education voucher (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        voucher_id: { type: 'string', description: 'The education voucher ID' },
      },
      required: ['voucher_id'],
    },
  },
  {
    name: 'coverflex_get_vouchers_bolt',
    description: 'Get Bolt (ride-sharing) vouchers (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_voucher_bolt',
    description: 'Get details of a specific Bolt voucher (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        voucher_id: { type: 'string', description: 'The Bolt voucher ID' },
      },
      required: ['voucher_id'],
    },
  },

  // Comprehensive insurance endpoints (18 total)
  {
    name: 'coverflex_get_insurance_policies',
    description: 'Get all insurance policies (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_policy',
    description: 'Get details of a specific insurance policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_dependants',
    description: 'Get dependants for a specific insurance policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_policy_coverage',
    description: 'Get coverage details for a policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_policy_claims',
    description: 'Get claims for a specific policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_policy_claim',
    description: 'Get details of a specific claim (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
        claim_id: { type: 'string', description: 'The claim ID' },
      },
      required: ['policy_id', 'claim_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_policy_documents',
    description: 'Get documents for a specific policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_health',
    description: 'Get health insurance overview (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_policy',
    description: 'Get specific health insurance policy (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        policy_id: { type: 'string', description: 'The health policy ID' },
      },
      required: ['policy_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_health_providers',
    description: 'Get health insurance network providers (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_coverage',
    description: 'Get health insurance coverage details (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_claims',
    description: 'Get health insurance claims (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_claim',
    description: 'Get specific health insurance claim details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        claim_id: { type: 'string', description: 'The health claim ID' },
      },
      required: ['claim_id'],
    },
  },
  {
    name: 'coverflex_get_insurance_health_network',
    description: 'Get health insurance provider network (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_dependants',
    description: 'Get health insurance dependants (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_health_benefits',
    description: 'Get health insurance benefits breakdown (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_dental',
    description: 'Get dental insurance information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_life',
    description: 'Get life insurance information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_insurance_accident',
    description: 'Get accident insurance information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Extended savings endpoints
  {
    name: 'coverflex_get_savings',
    description: 'Get all savings accounts (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_savings_account',
    description: 'Get details of a specific savings account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The savings account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_savings_account_transactions',
    description: 'Get transactions for a savings account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The savings account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_savings_account_performance',
    description: 'Get performance/returns for a savings account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The savings account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_savings_funds',
    description: 'Get available savings funds (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_savings_fund',
    description: 'Get details of a specific savings fund (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        fund_id: { type: 'string', description: 'The savings fund ID' },
      },
      required: ['fund_id'],
    },
  },

  // Extended pension endpoints
  {
    name: 'coverflex_get_pension',
    description: 'Get pension plan information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_pension_account',
    description: 'Get details of a specific pension account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The pension account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_pension_account_contributions',
    description: 'Get contributions for a pension account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The pension account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_pension_account_performance',
    description: 'Get performance/returns for a pension account (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        account_id: { type: 'string', description: 'The pension account ID' },
      },
      required: ['account_id'],
    },
  },
  {
    name: 'coverflex_get_pension_funds',
    description: 'Get available pension funds (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_pension_fund',
    description: 'Get details of a specific pension fund (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        fund_id: { type: 'string', description: 'The pension fund ID' },
      },
      required: ['fund_id'],
    },
  },

  // Extended FlexPay endpoints
  {
    name: 'coverflex_get_flexpay',
    description: 'Get FlexPay (salary advance) overview (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flexpay_info',
    description: 'Get FlexPay (salary advance) information (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flexpay_eligibility',
    description: 'Get FlexPay eligibility status (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flexpay_history',
    description: 'Get FlexPay usage history (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_flexpay_config',
    description: 'Get FlexPay configuration (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Extended marketplace endpoints
  {
    name: 'coverflex_get_marketplace',
    description: 'Get marketplace overview (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_marketplace_categories',
    description: 'Get marketplace categories (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_marketplace_products',
    description: 'Get marketplace products (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_marketplace_product',
    description: 'Get specific marketplace product details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        product_id: { type: 'string', description: 'The marketplace product ID' },
      },
      required: ['product_id'],
    },
  },
  {
    name: 'coverflex_get_marketplace_apple_store',
    description: 'Get Apple Store marketplace integration (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_marketplace_apple_store_products',
    description: 'Get Apple Store products in marketplace (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Extended discount endpoints
  {
    name: 'coverflex_get_discounts',
    description: 'Get available discounts with optional category filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        category: { type: 'string', description: 'Filter by category' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_discount',
    description: 'Get details of a specific discount (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        discount_id: { type: 'string', description: 'The discount ID' },
      },
      required: ['discount_id'],
    },
  },
  {
    name: 'coverflex_get_discount_categories',
    description: 'Get discount categories (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_discount_promo_codes',
    description: 'Get available promo codes (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_discount_promo_code',
    description: 'Get specific promo code details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        code_id: { type: 'string', description: 'The promo code ID' },
      },
      required: ['code_id'],
    },
  },

  // Extended notification endpoints
  {
    name: 'coverflex_get_notifications',
    description: 'Get notifications with optional read filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        read: { type: 'boolean', description: 'Filter by read status' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_notification',
    description: 'Get details of a specific notification (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        notification_id: { type: 'string', description: 'The notification ID' },
      },
      required: ['notification_id'],
    },
  },
  {
    name: 'coverflex_get_notification_preferences',
    description: 'Get notification preferences (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_notifications_unread',
    description: 'Get unread notifications only (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Extended document endpoints
  {
    name: 'coverflex_get_documents',
    description: 'Get documents (payslips, tax forms, etc.) with optional type filter and pagination (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        type: { type: 'string', description: 'Filter by document type' },
        limit: { type: 'number', description: 'Maximum number of results' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'coverflex_get_document',
    description: 'Get details of a specific document (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        document_id: { type: 'string', description: 'The document ID' },
      },
      required: ['document_id'],
    },
  },
  {
    name: 'coverflex_get_documents_payslips',
    description: 'Get all payslips (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_document_payslip',
    description: 'Get specific payslip details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        payslip_id: { type: 'string', description: 'The payslip ID' },
      },
      required: ['payslip_id'],
    },
  },
  {
    name: 'coverflex_get_documents_tax',
    description: 'Get all tax documents (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_document_tax',
    description: 'Get specific tax document details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        tax_id: { type: 'string', description: 'The tax document ID' },
      },
      required: ['tax_id'],
    },
  },
  {
    name: 'coverflex_get_documents_contracts',
    description: 'Get all employment contracts (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },

  // Spotlight endpoints
  {
    name: 'coverflex_get_spotlights',
    description: 'Get spotlights (featured content/promotions) (UNVERIFIED endpoint).',
    inputSchema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'coverflex_get_spotlight',
    description: 'Get specific spotlight details (UNVERIFIED endpoint).',
    inputSchema: {
      type: 'object' as const,
      properties: {
        spotlight_id: { type: 'string', description: 'The spotlight ID' },
      },
      required: ['spotlight_id'],
    },
  },

  // Generic endpoint
  {
    name: 'coverflex_get',
    description: 'Generic read-only GET request to any /employee/* endpoint. Use for endpoints not covered by specific tools. Path must start with /employee/.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        path: { type: 'string', description: 'The API path to GET (must start with /employee/)' },
      },
      required: ['path'],
    },
  },
];
