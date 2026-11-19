import {
  CoverflexAPIError,
  CoverflexOTPRequiredError,
  CoverflexSCARequiredError,
} from '../api/client.js';
import type { ScaRequiredResult, ToolFailure } from '../types/write.js';

export function scaResult(error: CoverflexSCARequiredError): ScaRequiredResult {
  return {
    sca_required: true,
    action: error.action,
    operation_id: error.pendingKey,
    server_operation_id: error.scaChallenge.operation_id || undefined,
    otp_channel: error.scaChallenge.otp_channel || undefined,
    send_to: error.scaChallenge.send_to || undefined,
    http_status: error.httpStatus,
    already_pending: error.alreadyPending,
    method: error.method,
    path: error.path,
    message: `${error.message} Call coverflex_sca_submit_otp with this operation_id. To resend the code, repeat the original request; /employee/sca/send-otp is unused by the web app.`,
  };
}

export function apiFailure(error: CoverflexAPIError, message?: string): ToolFailure {
  const body = error.response ?? null;
  return {
    ok: false,
    status: error.statusCode,
    body,
    error: message ?? `${error.message}`,
  };
}

export function otpRequiredResult(error: CoverflexOTPRequiredError): ToolFailure {
  return {
    ok: false,
    otp_required: true,
    otp_channel: error.otp_channel,
    phone_last_digits: error.phone_last_digits,
    error: error.message,
  };
}

export function toolFailure(error: unknown): ToolFailure | ScaRequiredResult {
  if (error instanceof CoverflexOTPRequiredError) return otpRequiredResult(error);
  if (error instanceof CoverflexSCARequiredError) return scaResult(error);
  if (error instanceof CoverflexAPIError) return apiFailure(error);
  if (error instanceof Error) return { ok: false, error: error.message };
  return { ok: false, error: 'Unknown error occurred' };
}
