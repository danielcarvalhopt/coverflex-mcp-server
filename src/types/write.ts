export interface ScaRequiredResult {
  sca_required: true;
  code: 'SCA_REQUIRED';
  action: string;
  operation_id: string;
  order_id?: string;
  server_operation_id?: string;
  otp_channel?: string;
  send_to?: string;
  http_status: number;
  already_pending: boolean;
  method: string;
  path: string;
  message: string;
}

export interface NeedsConfirmationResult {
  needs_confirmation: true;
  code?: 'REIMBURSEMENT_CONFIRMATION_REQUIRED';
  order_id: string;
  status: number;
  errors: unknown;
  message: string;
}

export interface ToolFailure {
  ok: false;
  code?: string;
  error: string;
  status?: number;
  order_id?: string;
  idempotency_key?: string;
  body?: unknown;
  otp_required?: boolean;
  otp_channel?: string;
  phone_last_digits?: string;
}

export interface ToolSuccess {
  ok: true;
  data: unknown;
}
