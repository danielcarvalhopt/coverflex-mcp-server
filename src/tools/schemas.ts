import { z } from 'zod';

export const SubmitOTPSchema = z.object({
  otp: z.string().describe('The OTP code received via SMS'),
});

export const GetCardSchema = z.object({
  card_id: z.string().describe('The card ID'),
});

export const GetPocketSchema = z.object({
  pocket_id: z.string().describe('The pocket ID'),
});

export const GetMovementsSchema = z.object({
  from_date: z.string().optional().describe('Start date (YYYY-MM-DD)'),
  to_date: z.string().optional().describe('End date (YYYY-MM-DD)'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetOperationsSchema = z.object({
  from_date: z.string().optional().describe('Start date (YYYY-MM-DD)'),
  to_date: z.string().optional().describe('End date (YYYY-MM-DD)'),
  pocket_id: z.string().optional().describe('Filter by pocket ID'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
  version: z.enum(['v1', 'v2']).optional().describe('API version (v1 or v2)'),
});

export const GetOperationSchema = z.object({
  operation_id: z.string().describe('The operation ID'),
});

export const GetBenefitSchema = z.object({
  benefit_id: z.string().describe('The benefit ID'),
});

export const GetFlexPlafondBreakdownSchema = z.object({
  period_id: z.string().describe('The period ID'),
});

export const GetReimbursementsSchema = z.object({
  status: z.string().optional().describe('Filter by status'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetReimbursementSchema = z.object({
  reimbursement_id: z.string().describe('The reimbursement ID'),
});

export const GetOrdersSchema = z.object({
  status: z.string().optional().describe('Filter by status'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetOrderSchema = z.object({
  order_id: z.string().describe('The order ID'),
});

export const GetVouchersSchema = z.object({
  status: z.string().optional().describe('Filter by status'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetVoucherSchema = z.object({
  voucher_id: z.string().describe('The voucher ID'),
});

export const GetInsurancePolicySchema = z.object({
  policy_id: z.string().describe('The policy ID'),
});

export const GetInsuranceDependantsSchema = z.object({
  policy_id: z.string().describe('The policy ID'),
});

export const GetSavingsAccountSchema = z.object({
  account_id: z.string().describe('The savings account ID'),
});

export const GetPensionAccountSchema = z.object({
  account_id: z.string().describe('The pension account ID'),
});

export const GetDiscountsSchema = z.object({
  category: z.string().optional().describe('Filter by category'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetDiscountSchema = z.object({
  discount_id: z.string().describe('The discount ID'),
});

export const GetFamilyMemberSchema = z.object({
  member_id: z.string().describe('The family member ID'),
});

export const GetNotificationsSchema = z.object({
  read: z.boolean().optional().describe('Filter by read status'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetNotificationSchema = z.object({
  notification_id: z.string().describe('The notification ID'),
});

export const GetDocumentsSchema = z.object({
  type: z.string().optional().describe('Filter by document type'),
  limit: z.number().optional().describe('Maximum number of results'),
  offset: z.number().optional().describe('Pagination offset'),
});

export const GetDocumentSchema = z.object({
  document_id: z.string().describe('The document ID'),
});

export const GetCardLimitsSchema = z.object({
  card_id: z.string().describe('The card ID'),
});

export const GetCardExternalSchema = z.object({
  card_id: z.string().describe('The external card ID'),
});

export const GetPocketHistorySchema = z.object({
  pocket_id: z.string().describe('The pocket ID'),
});

export const GetMovementSchema = z.object({
  movement_id: z.string().describe('The movement ID'),
});

export const GetOperationV2Schema = z.object({
  operation_id: z.string().describe('The operation ID'),
});

export const GetBenefitV2Schema = z.object({
  benefit_id: z.string().describe('The benefit ID'),
});

export const GetFlexPlafondPeriodSchema = z.object({
  period_id: z.string().describe('The period ID'),
});

export const GetMealLoyaltyCardSchema = z.object({
  card_id: z.string().describe('The loyalty card ID'),
});

export const GetBudgetSchema = z.object({
  budget_id: z.string().describe('The budget ID'),
});

export const GetBudgetsApplicationSchema = z.object({
  application_id: z.string().describe('The application ID'),
});

export const GetBudgetsExpenseSchema = z.object({
  expense_id: z.string().describe('The expense ID'),
});

export const GetOrderRecurringSchema = z.object({
  order_id: z.string().describe('The recurring order ID'),
});

export const GetVoucherNurserySchema = z.object({
  voucher_id: z.string().describe('The nursery voucher ID'),
});

export const GetVoucherEducationSchema = z.object({
  voucher_id: z.string().describe('The education voucher ID'),
});

export const GetVoucherBoltSchema = z.object({
  voucher_id: z.string().describe('The Bolt voucher ID'),
});

export const GetInsurancePolicyClaimSchema = z.object({
  policy_id: z.string().describe('The policy ID'),
  claim_id: z.string().describe('The claim ID'),
});

export const GetInsuranceHealthPolicySchema = z.object({
  policy_id: z.string().describe('The health policy ID'),
});

export const GetInsuranceHealthClaimSchema = z.object({
  claim_id: z.string().describe('The health claim ID'),
});

export const GetSavingsAccountTransactionsSchema = z.object({
  account_id: z.string().describe('The savings account ID'),
});

export const GetSavingsFundSchema = z.object({
  fund_id: z.string().describe('The savings fund ID'),
});

export const GetPensionAccountContributionsSchema = z.object({
  account_id: z.string().describe('The pension account ID'),
});

export const GetPensionFundSchema = z.object({
  fund_id: z.string().describe('The pension fund ID'),
});

export const GetMarketplaceProductSchema = z.object({
  product_id: z.string().describe('The marketplace product ID'),
});

export const GetDiscountPromoCodeSchema = z.object({
  code_id: z.string().describe('The promo code ID'),
});

export const GetDocumentPayslipSchema = z.object({
  payslip_id: z.string().describe('The payslip ID'),
});

export const GetDocumentTaxSchema = z.object({
  tax_id: z.string().describe('The tax document ID'),
});

export const GetSpotlightSchema = z.object({
  spotlight_id: z.string().describe('The spotlight ID'),
});

export const GenericGetSchema = z.object({
  path: z
    .string()
    .describe('The API path to GET (must start with /employee/)'),
});
