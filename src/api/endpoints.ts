import type { CoverflexClient } from './client.js';
import type {
  Card,
  Pocket,
  Movement,
  Operation,
  Benefit,
  Company,
  Compensation,
  Family,
  Profile,
  Reimbursement,
  Order,
  Voucher,
  InsurancePolicy,
  Document,
  Notification,
  FlexPlafond,
  Savings,
  FlexPay,
  MealSettings,
  Discount,
} from '../types/index.js';

export class CoverflexAPI {
  constructor(private client: CoverflexClient) {}

  async getCards(): Promise<Card[]> {
    return this.client.get<Card[]>('/employee/cards');
  }

  async getCard(cardId: string): Promise<Card> {
    return this.client.get<Card>(`/employee/card/${cardId}`);
  }

  async getCardStatus(cardId: string): Promise<{ status: string }> {
    return this.client.get<{ status: string }>(`/employee/cards/${cardId}/status`);
  }

  async getPockets(): Promise<Pocket[]> {
    return this.client.get<Pocket[]>('/employee/pockets');
  }

  async getPocket(pocketId: string): Promise<Pocket> {
    return this.client.get<Pocket>(`/employee/pockets/${pocketId}`);
  }

  async getMovements(params?: {
    from_date?: string;
    to_date?: string;
    limit?: number;
    offset?: number;
  }): Promise<Movement[]> {
    const query = new URLSearchParams();
    if (params?.from_date) query.append('from_date', params.from_date);
    if (params?.to_date) query.append('to_date', params.to_date);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Movement[]>(
      `/employee/movements${queryString ? `?${queryString}` : ''}`
    );
  }

  async getOperationsV1(params?: {
    from_date?: string;
    to_date?: string;
    pocket_id?: string;
    limit?: number;
    offset?: number;
  }): Promise<Operation[]> {
    const query = new URLSearchParams();
    if (params?.from_date) query.append('from_date', params.from_date);
    if (params?.to_date) query.append('to_date', params.to_date);
    if (params?.pocket_id) query.append('pocket_id', params.pocket_id);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Operation[]>(
      `/employee/operations${queryString ? `?${queryString}` : ''}`
    );
  }

  async getOperationsV2(params?: {
    from_date?: string;
    to_date?: string;
    pocket_id?: string;
    limit?: number;
    offset?: number;
  }): Promise<Operation[]> {
    const query = new URLSearchParams();
    if (params?.from_date) query.append('from_date', params.from_date);
    if (params?.to_date) query.append('to_date', params.to_date);
    if (params?.pocket_id) query.append('pocket_id', params.pocket_id);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Operation[]>(
      `/employee/v2/operations${queryString ? `?${queryString}` : ''}`
    );
  }

  async getOperation(operationId: string): Promise<Operation> {
    return this.client.get<Operation>(`/employee/operations/${operationId}`);
  }

  async getBenefits(): Promise<Benefit[]> {
    return this.client.get<Benefit[]>('/employee/benefits');
  }

  async getBenefit(benefitId: string): Promise<Benefit> {
    return this.client.get<Benefit>(`/employee/benefits/${benefitId}`);
  }

  async getBenefitDetails(benefitId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/benefits/${benefitId}/details`);
  }

  async getFlexPlafondSummary(): Promise<FlexPlafond> {
    return this.client.get<FlexPlafond>('/employee/flexible-plafond/summary');
  }

  async getFlexPlafondPeriods(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/flexible-plafond/periods');
  }

  async getFlexPlafondBreakdown(periodId: string): Promise<unknown> {
    return this.client.get<unknown>(
      `/employee/flexible-plafond/periods/${periodId}/breakdown`
    );
  }

  async getMealSettings(): Promise<MealSettings> {
    return this.client.get<MealSettings>('/employee/meal/settings');
  }

  async getMealNetwork(): Promise<unknown> {
    return this.client.get<unknown>('/employee/meal/network');
  }

  async getReimbursements(params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Reimbursement[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Reimbursement[]>(
      `/employee/reimbursements${queryString ? `?${queryString}` : ''}`
    );
  }

  async getReimbursement(reimbursementId: string): Promise<Reimbursement> {
    return this.client.get<Reimbursement>(
      `/employee/reimbursements/${reimbursementId}`
    );
  }

  async getOrders(params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Order[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Order[]>(
      `/employee/orders${queryString ? `?${queryString}` : ''}`
    );
  }

  async getOrder(orderId: string): Promise<Order> {
    return this.client.get<Order>(`/employee/orders/${orderId}`);
  }

  async getVouchers(params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<Voucher[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Voucher[]>(
      `/employee/vouchers${queryString ? `?${queryString}` : ''}`
    );
  }

  async getVoucher(voucherId: string): Promise<Voucher> {
    return this.client.get<Voucher>(`/employee/vouchers/${voucherId}`);
  }

  async getInsurancePolicies(): Promise<InsurancePolicy[]> {
    return this.client.get<InsurancePolicy[]>('/employee/insurance/policies');
  }

  async getInsurancePolicy(policyId: string): Promise<InsurancePolicy> {
    return this.client.get<InsurancePolicy>(
      `/employee/insurance/policies/${policyId}`
    );
  }

  async getInsuranceDependants(policyId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(
      `/employee/insurance/policies/${policyId}/dependants`
    );
  }

  async getSavings(): Promise<Savings[]> {
    return this.client.get<Savings[]>('/employee/savings');
  }

  async getSavingsAccount(accountId: string): Promise<Savings> {
    return this.client.get<Savings>(`/employee/savings/${accountId}`);
  }

  async getPension(): Promise<unknown> {
    return this.client.get<unknown>('/employee/pension');
  }

  async getPensionAccount(accountId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/pension/${accountId}`);
  }

  async getFlexPayInfo(): Promise<FlexPay> {
    return this.client.get<FlexPay>('/employee/flexpay/info');
  }

  async getMarketplace(): Promise<unknown> {
    return this.client.get<unknown>('/employee/marketplace');
  }

  async getMarketplaceCategories(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/marketplace/categories');
  }

  async getDiscounts(params?: {
    category?: string;
    limit?: number;
    offset?: number;
  }): Promise<Discount[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Discount[]>(
      `/employee/discounts${queryString ? `?${queryString}` : ''}`
    );
  }

  async getDiscount(discountId: string): Promise<Discount> {
    return this.client.get<Discount>(`/employee/discounts/${discountId}`);
  }

  async getProfile(): Promise<Profile> {
    return this.client.get<Profile>('/employee/profile');
  }

  async getFamily(): Promise<Family[]> {
    return this.client.get<Family[]>('/employee/family');
  }

  async getFamilyMember(memberId: string): Promise<Family> {
    return this.client.get<Family>(`/employee/family/${memberId}`);
  }

  async getCompany(): Promise<Company> {
    return this.client.get<Company>('/employee/company');
  }

  async getCompensation(): Promise<Compensation> {
    return this.client.get<Compensation>('/employee/compensation');
  }

  async getNotifications(params?: {
    read?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Notification[]> {
    const query = new URLSearchParams();
    if (params?.read !== undefined) query.append('read', params.read.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Notification[]>(
      `/employee/notifications${queryString ? `?${queryString}` : ''}`
    );
  }

  async getNotification(notificationId: string): Promise<Notification> {
    return this.client.get<Notification>(
      `/employee/notifications/${notificationId}`
    );
  }

  async getDocuments(params?: {
    type?: string;
    limit?: number;
    offset?: number;
  }): Promise<Document[]> {
    const query = new URLSearchParams();
    if (params?.type) query.append('type', params.type);
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.offset) query.append('offset', params.offset.toString());
    const queryString = query.toString();
    return this.client.get<Document[]>(
      `/employee/documents${queryString ? `?${queryString}` : ''}`
    );
  }

  async getDocument(documentId: string): Promise<Document> {
    return this.client.get<Document>(`/employee/documents/${documentId}`);
  }

  // Profile endpoints
  async getProfileAddress(): Promise<unknown> {
    return this.client.get<unknown>('/employee/profile/address');
  }

  async getProfileFiscal(): Promise<unknown> {
    return this.client.get<unknown>('/employee/profile/fiscal');
  }

  async getProfileFiscalProfile(): Promise<unknown> {
    return this.client.get<unknown>('/employee/profile/fiscal/profile');
  }

  async getProfilePhone(): Promise<unknown> {
    return this.client.get<unknown>('/employee/profile/phone');
  }

  async getProfileEmail(): Promise<unknown> {
    return this.client.get<unknown>('/employee/profile/email');
  }

  async getCompensationHistory(): Promise<unknown> {
    return this.client.get<unknown>('/employee/compensation/history');
  }

  // Extended card endpoints
  async getCardLimits(cardId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/cards/${cardId}/limits`);
  }

  async getCardsExternal(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/cards/external');
  }

  async getCardExternal(cardId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/cards/external/${cardId}`);
  }

  // Extended pocket endpoints
  async getPocketBalance(pocketId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/pockets/${pocketId}/balance`);
  }

  async getPocketHistory(pocketId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(`/employee/pockets/${pocketId}/history`);
  }

  // Extended transaction endpoints
  async getMovement(movementId: string): Promise<Movement> {
    return this.client.get<Movement>(`/employee/movements/${movementId}`);
  }

  async getOperationV2(operationId: string): Promise<Operation> {
    return this.client.get<Operation>(`/employee/v2/operations/${operationId}`);
  }

  // Benefits v2 endpoints
  async getBenefitsV2(): Promise<Benefit[]> {
    return this.client.get<Benefit[]>('/employee/v2/benefits');
  }

  async getBenefitsCatalog(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/v2/benefits/catalog');
  }

  async getBenefitV2(benefitId: string): Promise<Benefit> {
    return this.client.get<Benefit>(`/employee/v2/benefits/${benefitId}`);
  }

  async getBenefitsAvailable(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/benefits/available');
  }

  // Extended flex plafond endpoints
  async getFlexPlafondPeriod(periodId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/flexible-plafond/periods/${periodId}`);
  }

  async getFlexPlafondRollover(): Promise<unknown> {
    return this.client.get<unknown>('/employee/flexible-plafond/rollover');
  }

  async getFlexPlafondConfig(): Promise<unknown> {
    return this.client.get<unknown>('/employee/flexible-plafond/config');
  }

  // Comprehensive meal endpoints
  async getMeal(): Promise<unknown> {
    return this.client.get<unknown>('/employee/meal');
  }

  async getMealConfig(): Promise<unknown> {
    return this.client.get<unknown>('/employee/meal/config');
  }

  async getMealCredits(): Promise<unknown> {
    return this.client.get<unknown>('/employee/meal/credits');
  }

  async getMealBalance(): Promise<unknown> {
    return this.client.get<unknown>('/employee/meal/balance');
  }

  async getMealCharges(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/meal/charges');
  }

  async getMealLoyaltyCards(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/meal/loyalty-cards');
  }

  async getMealLoyaltyCard(cardId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/meal/loyalty-cards/${cardId}`);
  }

  // Budget endpoints
  async getBudgets(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/budgets');
  }

  async getBudget(budgetId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/budgets/${budgetId}`);
  }

  async getBudgetsApplications(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/budgets/applications');
  }

  async getBudgetsApplication(applicationId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/budgets/applications/${applicationId}`);
  }

  async getBudgetsExpenses(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/budgets/expenses');
  }

  async getBudgetsExpense(expenseId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/budgets/expenses/${expenseId}`);
  }

  // Extended reimbursement endpoints
  async getReimbursementCategories(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/reimbursements/categories');
  }

  // Extended order endpoints
  async getOrdersRecurring(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/orders/recurring');
  }

  async getOrderRecurring(orderId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/orders/recurring/${orderId}`);
  }

  // Extended voucher endpoints
  async getVouchersNursery(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/vouchers/nursery');
  }

  async getVoucherNursery(voucherId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/vouchers/nursery/${voucherId}`);
  }

  async getVouchersEducation(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/vouchers/education');
  }

  async getVoucherEducation(voucherId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/vouchers/education/${voucherId}`);
  }

  async getVouchersBolt(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/vouchers/bolt');
  }

  async getVoucherBolt(voucherId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/vouchers/bolt/${voucherId}`);
  }

  // Comprehensive insurance endpoints
  async getInsurancePolicyCoverage(policyId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/insurance/policies/${policyId}/coverage`);
  }

  async getInsurancePolicyClaims(policyId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(`/employee/insurance/policies/${policyId}/claims`);
  }

  async getInsurancePolicyClaim(policyId: string, claimId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/insurance/policies/${policyId}/claims/${claimId}`);
  }

  async getInsurancePolicyDocuments(policyId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(`/employee/insurance/policies/${policyId}/documents`);
  }

  async getInsuranceHealth(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/health');
  }

  async getInsuranceHealthPolicy(policyId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/insurance/health/${policyId}`);
  }

  async getInsuranceHealthProviders(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/insurance/health/providers');
  }

  async getInsuranceHealthCoverage(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/health/coverage');
  }

  async getInsuranceHealthClaims(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/insurance/health/claims');
  }

  async getInsuranceHealthClaim(claimId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/insurance/health/claims/${claimId}`);
  }

  async getInsuranceHealthNetwork(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/health/network');
  }

  async getInsuranceHealthDependants(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/insurance/health/dependants');
  }

  async getInsuranceHealthBenefits(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/health/benefits');
  }

  async getInsuranceDental(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/dental');
  }

  async getInsuranceLife(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/life');
  }

  async getInsuranceAccident(): Promise<unknown> {
    return this.client.get<unknown>('/employee/insurance/accident');
  }

  // Extended savings endpoints
  async getSavingsAccountTransactions(accountId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(`/employee/savings/${accountId}/transactions`);
  }

  async getSavingsAccountPerformance(accountId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/savings/${accountId}/performance`);
  }

  async getSavingsFunds(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/savings/funds');
  }

  async getSavingsFund(fundId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/savings/funds/${fundId}`);
  }

  // Extended pension endpoints
  async getPensionAccountContributions(accountId: string): Promise<unknown[]> {
    return this.client.get<unknown[]>(`/employee/pension/${accountId}/contributions`);
  }

  async getPensionAccountPerformance(accountId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/pension/${accountId}/performance`);
  }

  async getPensionFunds(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/pension/funds');
  }

  async getPensionFund(fundId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/pension/funds/${fundId}`);
  }

  // Extended flexpay endpoints
  async getFlexPay(): Promise<unknown> {
    return this.client.get<unknown>('/employee/flexpay');
  }

  async getFlexPayEligibility(): Promise<unknown> {
    return this.client.get<unknown>('/employee/flexpay/eligibility');
  }

  async getFlexPayHistory(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/flexpay/history');
  }

  async getFlexPayConfig(): Promise<unknown> {
    return this.client.get<unknown>('/employee/flexpay/config');
  }

  // Extended marketplace endpoints
  async getMarketplaceProducts(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/marketplace/products');
  }

  async getMarketplaceProduct(productId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/marketplace/products/${productId}`);
  }

  async getMarketplaceAppleStore(): Promise<unknown> {
    return this.client.get<unknown>('/employee/marketplace/apple-store');
  }

  async getMarketplaceAppleStoreProducts(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/marketplace/apple-store/products');
  }

  // Extended discount endpoints
  async getDiscountCategories(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/discounts/categories');
  }

  async getDiscountPromoCodes(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/discounts/promo-codes');
  }

  async getDiscountPromoCode(codeId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/discounts/promo-codes/${codeId}`);
  }

  // Extended notification endpoints
  async getNotificationPreferences(): Promise<unknown> {
    return this.client.get<unknown>('/employee/notifications/preferences');
  }

  async getNotificationsUnread(): Promise<Notification[]> {
    return this.client.get<Notification[]>('/employee/notifications/unread');
  }

  // Extended document endpoints
  async getDocumentsPayslips(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/documents/payslips');
  }

  async getDocumentPayslip(payslipId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/documents/payslips/${payslipId}`);
  }

  async getDocumentsTax(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/documents/tax');
  }

  async getDocumentTax(taxId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/documents/tax/${taxId}`);
  }

  async getDocumentsContracts(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/documents/contracts');
  }

  // Spotlight endpoints
  async getSpotlights(): Promise<unknown[]> {
    return this.client.get<unknown[]>('/employee/spotlights');
  }

  async getSpotlight(spotlightId: string): Promise<unknown> {
    return this.client.get<unknown>(`/employee/spotlights/${spotlightId}`);
  }

  async genericGet<T>(path: string): Promise<T> {
    if (!path.startsWith('/employee/')) {
      throw new Error('Path must start with /employee/');
    }
    return this.client.get<T>(path);
  }
}
