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

  async genericGet<T>(path: string): Promise<T> {
    if (!path.startsWith('/employee/')) {
      throw new Error('Path must start with /employee/');
    }
    return this.client.get<T>(path);
  }
}
