export interface ScaRequiredResult {
  sca_required: true;
  action: string;
  operation_id: string;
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
  order_id: string;
  status: number;
  errors: unknown;
  message: string;
}

export interface ToolFailure {
  ok: false;
  error: string;
  status?: number;
  body?: unknown;
  otp_required?: boolean;
  otp_channel?: string;
  phone_last_digits?: string;
}

export interface ToolSuccess {
  ok: true;
  data: unknown;
}
