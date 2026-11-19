import type { CoverflexAPI } from '../api/endpoints.js';
import * as schemas from './schemas.js';

type ToolHandler = (api: CoverflexAPI, args: unknown) => Promise<unknown>;

export const TOOL_HANDLERS: Record<string, ToolHandler> = {
  // OTP (handled specially in index.ts, not here)
  async coverflex_submit_otp(_api, _args) {
    throw new Error('OTP submission should be handled in main index');
  },

  // Profile
  async coverflex_get_profile(api) {
    return api.getProfile();
  },
  async coverflex_get_profile_address(api) {
    return api.getProfileAddress();
  },
  async coverflex_get_profile_fiscal(api) {
    return api.getProfileFiscal();
  },
  async coverflex_get_profile_fiscal_profile(api) {
    return api.getProfileFiscalProfile();
  },
  async coverflex_get_profile_phone(api) {
    return api.getProfilePhone();
  },
  async coverflex_get_profile_email(api) {
    return api.getProfileEmail();
  },

  // Company
  async coverflex_get_company(api) {
    return api.getCompany();
  },
  async coverflex_get_compensation(api) {
    return api.getCompensation();
  },
  async coverflex_get_compensation_history(api) {
    return api.getCompensationHistory();
  },

  // Family
  async coverflex_get_family(api) {
    return api.getFamily();
  },
  async coverflex_get_family_member(api, args) {
    const { member_id } = schemas.GetFamilyMemberSchema.parse(args);
    return api.getFamilyMember(member_id);
  },

  // Cards
  async coverflex_get_cards(api) {
    return api.getCards();
  },
  async coverflex_get_card(api, args) {
    const { card_id } = schemas.GetCardSchema.parse(args);
    return api.getCard(card_id);
  },
  async coverflex_get_card_status(api, args) {
    const { card_id } = schemas.GetCardSchema.parse(args);
    return api.getCardStatus(card_id);
  },
  async coverflex_get_card_limits(api, args) {
    const { card_id } = schemas.GetCardLimitsSchema.parse(args);
    return api.getCardLimits(card_id);
  },
  async coverflex_get_cards_external(api) {
    return api.getCardsExternal();
  },
  async coverflex_get_card_external(api, args) {
    const { card_id } = schemas.GetCardExternalSchema.parse(args);
    return api.getCardExternal(card_id);
  },

  // Pockets
  async coverflex_get_pockets(api) {
    return api.getPockets();
  },
  async coverflex_get_pocket(api, args) {
    const { pocket_id } = schemas.GetPocketSchema.parse(args);
    return api.getPocket(pocket_id);
  },
  async coverflex_get_pocket_balance(api, args) {
    const { pocket_id } = schemas.GetPocketSchema.parse(args);
    return api.getPocketBalance(pocket_id);
  },
  async coverflex_get_pocket_history(api, args) {
    const { pocket_id } = schemas.GetPocketHistorySchema.parse(args);
    return api.getPocketHistory(pocket_id);
  },

  // Transactions
  async coverflex_get_movements(api, args) {
    const params = schemas.GetMovementsSchema.parse(args);
    return api.getMovements(params);
  },
  async coverflex_get_movement(api, args) {
    const { movement_id } = schemas.GetMovementSchema.parse(args);
    return api.getMovement(movement_id);
  },
  async coverflex_get_operations(api, args) {
    const params = schemas.GetOperationsSchema.parse(args);
    const version = params.version || 'v2';
    return version === 'v1' ? api.getOperationsV1(params) : api.getOperationsV2(params);
  },
  async coverflex_get_operation(api, args) {
    const { operation_id } = schemas.GetOperationSchema.parse(args);
    return api.getOperation(operation_id);
  },
  async coverflex_get_operation_v2(api, args) {
    const { operation_id } = schemas.GetOperationV2Schema.parse(args);
    return api.getOperationV2(operation_id);
  },

  // Benefits
  async coverflex_get_benefits(api) {
    return api.getBenefits();
  },
  async coverflex_get_benefit(api, args) {
    const { benefit_id } = schemas.GetBenefitSchema.parse(args);
    return api.getBenefit(benefit_id);
  },
  async coverflex_get_benefit_details(api, args) {
    const { benefit_id } = schemas.GetBenefitSchema.parse(args);
    return api.getBenefitDetails(benefit_id);
  },
  async coverflex_get_benefits_v2(api) {
    return api.getBenefitsV2();
  },
  async coverflex_get_benefits_catalog(api) {
    return api.getBenefitsCatalog();
  },
  async coverflex_get_benefit_v2(api, args) {
    const { benefit_id } = schemas.GetBenefitV2Schema.parse(args);
    return api.getBenefitV2(benefit_id);
  },
  async coverflex_get_benefits_available(api) {
    return api.getBenefitsAvailable();
  },

  // Flexible plafond
  async coverflex_get_flex_plafond_summary(api) {
    return api.getFlexPlafondSummary();
  },
  async coverflex_get_flex_plafond_periods(api) {
    return api.getFlexPlafondPeriods();
  },
  async coverflex_get_flex_plafond_period(api, args) {
    const { period_id } = schemas.GetFlexPlafondPeriodSchema.parse(args);
    return api.getFlexPlafondPeriod(period_id);
  },
  async coverflex_get_flex_plafond_breakdown(api, args) {
    const { period_id } = schemas.GetFlexPlafondBreakdownSchema.parse(args);
    return api.getFlexPlafondBreakdown(period_id);
  },
  async coverflex_get_flex_plafond_rollover(api) {
    return api.getFlexPlafondRollover();
  },
  async coverflex_get_flex_plafond_config(api) {
    return api.getFlexPlafondConfig();
  },

  // Meal
  async coverflex_get_meal(api) {
    return api.getMeal();
  },
  async coverflex_get_meal_settings(api) {
    return api.getMealSettings();
  },
  async coverflex_get_meal_config(api) {
    return api.getMealConfig();
  },
  async coverflex_get_meal_credits(api) {
    return api.getMealCredits();
  },
  async coverflex_get_meal_balance(api) {
    return api.getMealBalance();
  },
  async coverflex_get_meal_network(api) {
    return api.getMealNetwork();
  },
  async coverflex_get_meal_charges(api) {
    return api.getMealCharges();
  },
  async coverflex_get_meal_loyalty_cards(api) {
    return api.getMealLoyaltyCards();
  },
  async coverflex_get_meal_loyalty_card(api, args) {
    const { card_id } = schemas.GetMealLoyaltyCardSchema.parse(args);
    return api.getMealLoyaltyCard(card_id);
  },

  // Budgets
  async coverflex_get_budgets(api) {
    return api.getBudgets();
  },
  async coverflex_get_budget(api, args) {
    const { budget_id } = schemas.GetBudgetSchema.parse(args);
    return api.getBudget(budget_id);
  },
  async coverflex_get_budgets_applications(api) {
    return api.getBudgetsApplications();
  },
  async coverflex_get_budgets_application(api, args) {
    const { application_id } = schemas.GetBudgetsApplicationSchema.parse(args);
    return api.getBudgetsApplication(application_id);
  },
  async coverflex_get_budgets_expenses(api) {
    return api.getBudgetsExpenses();
  },
  async coverflex_get_budgets_expense(api, args) {
    const { expense_id } = schemas.GetBudgetsExpenseSchema.parse(args);
    return api.getBudgetsExpense(expense_id);
  },

  // Reimbursements
  async coverflex_get_reimbursements(api, args) {
    const params = schemas.GetReimbursementsSchema.parse(args);
    return api.getReimbursements(params);
  },
  async coverflex_get_reimbursement(api, args) {
    const { reimbursement_id } = schemas.GetReimbursementSchema.parse(args);
    return api.getReimbursement(reimbursement_id);
  },
  async coverflex_get_reimbursement_categories(api) {
    return api.getReimbursementCategories();
  },

  // Orders
  async coverflex_get_orders(api, args) {
    const params = schemas.GetOrdersSchema.parse(args);
    return api.getOrders(params);
  },
  async coverflex_get_order(api, args) {
    const { order_id } = schemas.GetOrderSchema.parse(args);
    return api.getOrder(order_id);
  },
  async coverflex_get_orders_recurring(api) {
    return api.getOrdersRecurring();
  },
  async coverflex_get_order_recurring(api, args) {
    const { order_id } = schemas.GetOrderRecurringSchema.parse(args);
    return api.getOrderRecurring(order_id);
  },

  // Vouchers
  async coverflex_get_vouchers(api, args) {
    const params = schemas.GetVouchersSchema.parse(args);
    return api.getVouchers(params);
  },
  async coverflex_get_voucher(api, args) {
    const { voucher_id } = schemas.GetVoucherSchema.parse(args);
    return api.getVoucher(voucher_id);
  },
  async coverflex_get_vouchers_nursery(api) {
    return api.getVouchersNursery();
  },
  async coverflex_get_voucher_nursery(api, args) {
    const { voucher_id } = schemas.GetVoucherNurserySchema.parse(args);
    return api.getVoucherNursery(voucher_id);
  },
  async coverflex_get_vouchers_education(api) {
    return api.getVouchersEducation();
  },
  async coverflex_get_voucher_education(api, args) {
    const { voucher_id } = schemas.GetVoucherEducationSchema.parse(args);
    return api.getVoucherEducation(voucher_id);
  },
  async coverflex_get_vouchers_bolt(api) {
    return api.getVouchersBolt();
  },
  async coverflex_get_voucher_bolt(api, args) {
    const { voucher_id } = schemas.GetVoucherBoltSchema.parse(args);
    return api.getVoucherBolt(voucher_id);
  },

  // Insurance (19 tools)
  async coverflex_get_insurance_policies(api) {
    return api.getInsurancePolicies();
  },
  async coverflex_get_insurance_policy(api, args) {
    const { policy_id } = schemas.GetInsurancePolicySchema.parse(args);
    return api.getInsurancePolicy(policy_id);
  },
  async coverflex_get_insurance_dependants(api, args) {
    const { policy_id } = schemas.GetInsuranceDependantsSchema.parse(args);
    return api.getInsuranceDependants(policy_id);
  },
  async coverflex_get_insurance_policy_coverage(api, args) {
    const { policy_id } = schemas.GetInsurancePolicySchema.parse(args);
    return api.getInsurancePolicyCoverage(policy_id);
  },
  async coverflex_get_insurance_policy_claims(api, args) {
    const { policy_id } = schemas.GetInsurancePolicySchema.parse(args);
    return api.getInsurancePolicyClaims(policy_id);
  },
  async coverflex_get_insurance_policy_claim(api, args) {
    const { policy_id, claim_id } = schemas.GetInsurancePolicyClaimSchema.parse(args);
    return api.getInsurancePolicyClaim(policy_id, claim_id);
  },
  async coverflex_get_insurance_policy_documents(api, args) {
    const { policy_id } = schemas.GetInsurancePolicySchema.parse(args);
    return api.getInsurancePolicyDocuments(policy_id);
  },
  async coverflex_get_insurance_health(api) {
    return api.getInsuranceHealth();
  },
  async coverflex_get_insurance_health_policy(api, args) {
    const { policy_id } = schemas.GetInsuranceHealthPolicySchema.parse(args);
    return api.getInsuranceHealthPolicy(policy_id);
  },
  async coverflex_get_insurance_health_providers(api) {
    return api.getInsuranceHealthProviders();
  },
  async coverflex_get_insurance_health_coverage(api) {
    return api.getInsuranceHealthCoverage();
  },
  async coverflex_get_insurance_health_claims(api) {
    return api.getInsuranceHealthClaims();
  },
  async coverflex_get_insurance_health_claim(api, args) {
    const { claim_id } = schemas.GetInsuranceHealthClaimSchema.parse(args);
    return api.getInsuranceHealthClaim(claim_id);
  },
  async coverflex_get_insurance_health_network(api) {
    return api.getInsuranceHealthNetwork();
  },
  async coverflex_get_insurance_health_dependants(api) {
    return api.getInsuranceHealthDependants();
  },
  async coverflex_get_insurance_health_benefits(api) {
    return api.getInsuranceHealthBenefits();
  },
  async coverflex_get_insurance_dental(api) {
    return api.getInsuranceDental();
  },
  async coverflex_get_insurance_life(api) {
    return api.getInsuranceLife();
  },
  async coverflex_get_insurance_accident(api) {
    return api.getInsuranceAccident();
  },

  // Savings
  async coverflex_get_savings(api) {
    return api.getSavings();
  },
  async coverflex_get_savings_account(api, args) {
    const { account_id } = schemas.GetSavingsAccountSchema.parse(args);
    return api.getSavingsAccount(account_id);
  },
  async coverflex_get_savings_account_transactions(api, args) {
    const { account_id } = schemas.GetSavingsAccountTransactionsSchema.parse(args);
    return api.getSavingsAccountTransactions(account_id);
  },
  async coverflex_get_savings_account_performance(api, args) {
    const { account_id } = schemas.GetSavingsAccountSchema.parse(args);
    return api.getSavingsAccountPerformance(account_id);
  },
  async coverflex_get_savings_funds(api) {
    return api.getSavingsFunds();
  },
  async coverflex_get_savings_fund(api, args) {
    const { fund_id } = schemas.GetSavingsFundSchema.parse(args);
    return api.getSavingsFund(fund_id);
  },

  // Pension
  async coverflex_get_pension(api) {
    return api.getPension();
  },
  async coverflex_get_pension_account(api, args) {
    const { account_id } = schemas.GetPensionAccountSchema.parse(args);
    return api.getPensionAccount(account_id);
  },
  async coverflex_get_pension_account_contributions(api, args) {
    const { account_id } = schemas.GetPensionAccountContributionsSchema.parse(args);
    return api.getPensionAccountContributions(account_id);
  },
  async coverflex_get_pension_account_performance(api, args) {
    const { account_id } = schemas.GetPensionAccountSchema.parse(args);
    return api.getPensionAccountPerformance(account_id);
  },
  async coverflex_get_pension_funds(api) {
    return api.getPensionFunds();
  },
  async coverflex_get_pension_fund(api, args) {
    const { fund_id } = schemas.GetPensionFundSchema.parse(args);
    return api.getPensionFund(fund_id);
  },

  // FlexPay
  async coverflex_get_flexpay(api) {
    return api.getFlexPay();
  },
  async coverflex_get_flexpay_info(api) {
    return api.getFlexPayInfo();
  },
  async coverflex_get_flexpay_eligibility(api) {
    return api.getFlexPayEligibility();
  },
  async coverflex_get_flexpay_history(api) {
    return api.getFlexPayHistory();
  },
  async coverflex_get_flexpay_config(api) {
    return api.getFlexPayConfig();
  },

  // Marketplace
  async coverflex_get_marketplace(api) {
    return api.getMarketplace();
  },
  async coverflex_get_marketplace_categories(api) {
    return api.getMarketplaceCategories();
  },
  async coverflex_get_marketplace_products(api) {
    return api.getMarketplaceProducts();
  },
  async coverflex_get_marketplace_product(api, args) {
    const { product_id } = schemas.GetMarketplaceProductSchema.parse(args);
    return api.getMarketplaceProduct(product_id);
  },
  async coverflex_get_marketplace_apple_store(api) {
    return api.getMarketplaceAppleStore();
  },
  async coverflex_get_marketplace_apple_store_products(api) {
    return api.getMarketplaceAppleStoreProducts();
  },

  // Discounts
  async coverflex_get_discounts(api, args) {
    const params = schemas.GetDiscountsSchema.parse(args);
    return api.getDiscounts(params);
  },
  async coverflex_get_discount(api, args) {
    const { discount_id } = schemas.GetDiscountSchema.parse(args);
    return api.getDiscount(discount_id);
  },
  async coverflex_get_discount_categories(api) {
    return api.getDiscountCategories();
  },
  async coverflex_get_discount_promo_codes(api) {
    return api.getDiscountPromoCodes();
  },
  async coverflex_get_discount_promo_code(api, args) {
    const { code_id } = schemas.GetDiscountPromoCodeSchema.parse(args);
    return api.getDiscountPromoCode(code_id);
  },

  // Notifications
  async coverflex_get_notifications(api, args) {
    const params = schemas.GetNotificationsSchema.parse(args);
    return api.getNotifications(params);
  },
  async coverflex_get_notification(api, args) {
    const { notification_id } = schemas.GetNotificationSchema.parse(args);
    return api.getNotification(notification_id);
  },
  async coverflex_get_notification_preferences(api) {
    return api.getNotificationPreferences();
  },
  async coverflex_get_notifications_unread(api) {
    return api.getNotificationsUnread();
  },

  // Documents
  async coverflex_get_documents(api, args) {
    const params = schemas.GetDocumentsSchema.parse(args);
    return api.getDocuments(params);
  },
  async coverflex_get_document(api, args) {
    const { document_id } = schemas.GetDocumentSchema.parse(args);
    return api.getDocument(document_id);
  },
  async coverflex_get_documents_payslips(api) {
    return api.getDocumentsPayslips();
  },
  async coverflex_get_document_payslip(api, args) {
    const { payslip_id } = schemas.GetDocumentPayslipSchema.parse(args);
    return api.getDocumentPayslip(payslip_id);
  },
  async coverflex_get_documents_tax(api) {
    return api.getDocumentsTax();
  },
  async coverflex_get_document_tax(api, args) {
    const { tax_id } = schemas.GetDocumentTaxSchema.parse(args);
    return api.getDocumentTax(tax_id);
  },
  async coverflex_get_documents_contracts(api) {
    return api.getDocumentsContracts();
  },

  // Spotlights
  async coverflex_get_spotlights(api) {
    return api.getSpotlights();
  },
  async coverflex_get_spotlight(api, args) {
    const { spotlight_id } = schemas.GetSpotlightSchema.parse(args);
    return api.getSpotlight(spotlight_id);
  },

  // Generic
  async coverflex_get(api, args) {
    const { path } = schemas.GenericGetSchema.parse(args);
    return api.genericGet(path);
  },
};
