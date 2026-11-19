export interface AuthTokens {
  token: string;
  refresh_token: string;
  user_agent_token?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  user_agent_token?: string;
}

export interface LoginResponse201 {
  token: string;
  refresh_token: string;
}

export interface LoginResponse202 {
  otp_channel: string;
  phone_last_digits: string;
}

export interface OTPRequest {
  email: string;
  password: string;
  otp: string;
  otp_channel: string;
}

export interface TrustUserAgentResponse {
  token?: string;
  refresh_token?: string;
  user_agent_token: string;
}

export interface SCAChallenge {
  operation_id: string;
  otp_channel: string;
  send_to: string;
  action?: string;
}

export interface SCAAuthenticateRequest {
  action: string;
  otp: string;
  operation_id: string;
}

export interface Card {
  id: string;
  status: string;
  type: string;
  last_four_digits?: string;
  expiry_date?: string;
  holder_name?: string;
}

export interface Pocket {
  id: string;
  name: string;
  balance: number;
  currency: string;
  type: string;
}

export interface Movement {
  id: string;
  amount: number;
  currency: string;
  description: string;
  date: string;
  type: string;
  status: string;
}

export interface Operation {
  id: string;
  amount: number;
  currency: string;
  description: string;
  date: string;
  type: string;
  status: string;
  merchant?: string;
}

export interface Benefit {
  id: string;
  name: string;
  type: string;
  status: string;
  balance?: number;
  currency?: string;
}

export interface Company {
  id: string;
  name: string;
  tax_number?: string;
}

export interface Compensation {
  gross_salary?: number;
  net_salary?: number;
  currency?: string;
  benefits?: Record<string, unknown>;
}

export interface Family {
  id: string;
  name: string;
  relationship: string;
  birth_date?: string;
}

export interface Profile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  birth_date?: string;
  tax_number?: string;
}

export interface Reimbursement {
  id: string;
  amount: number;
  currency: string;
  status: string;
  description: string;
  date: string;
  category?: string;
}

export interface Order {
  id: string;
  amount: number;
  currency: string;
  status: string;
  date: string;
  items?: Array<{
    id: string;
    name: string;
    quantity: number;
    price: number;
  }>;
}

export interface Voucher {
  id: string;
  code: string;
  amount: number;
  currency: string;
  status: string;
  expiry_date?: string;
}

export interface InsurancePolicy {
  id: string;
  type: string;
  status: string;
  start_date: string;
  end_date?: string;
  provider?: string;
}

export interface Document {
  id: string;
  name: string;
  type: string;
  date: string;
  url?: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type?: string;
}

export interface FlexPlafond {
  total: number;
  used: number;
  available: number;
  currency: string;
}

export interface Savings {
  id: string;
  type: string;
  balance: number;
  currency: string;
  returns?: number;
}

export interface FlexPay {
  enabled: boolean;
  available_amount?: number;
  currency?: string;
}

export interface MealSettings {
  daily_limit?: number;
  monthly_limit?: number;
  currency?: string;
}

export interface Discount {
  id: string;
  merchant: string;
  description: string;
  discount_percentage?: number;
  category?: string;
}
