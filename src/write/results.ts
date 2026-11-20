import {
  CoverflexAPIError,
  CoverflexOTPRequiredError,
  CoverflexSCARequiredError,
  CoverflexTransportError,
} from '../api/client.js';
import type { ScaRequiredResult, ToolFailure } from '../types/write.js';
import { ApprovalError } from './approval.js';
import { InputError } from './files.js';

export function scaResult(error: CoverflexSCARequiredError): ScaRequiredResult {
  return {
    sca_required: true,
    code: 'SCA_REQUIRED',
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
    code: error.code ?? ([401, 403].includes(error.statusCode) ? 'ACCESS_DENIED' : 'API_ERROR'),
    status: error.statusCode,
    body,
    error: message ?? `${error.message}`,
  };
}

export function otpRequiredResult(error: CoverflexOTPRequiredError): ToolFailure {
  return {
    ok: false,
    code: 'LOGIN_OTP_REQUIRED',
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
  if (error instanceof CoverflexTransportError) {
    return {
      ok: false,
      code: error.code,
      ...(error.status ? { status: error.status } : {}),
      ...(error.idempotencyKey ? { idempotency_key: error.idempotencyKey } : {}),
      ...(error.orderId ? { order_id: error.orderId } : {}),
      error: error.message,
    };
  }
  if (error instanceof ApprovalError) return { ok: false, code: error.code, error: error.message };
  if (error instanceof InputError) return { ok: false, code: 'INVALID_INPUT', error: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', error: 'The MCP server could not complete the request.' };
}

export function classifyFailure(result: unknown): unknown {
  if (result && typeof result === 'object') {
    if ('ok' in result && result.ok === false && !('code' in result)) return { ...result, code: 'INVALID_INPUT' };
    if ('needs_confirmation' in result && result.needs_confirmation === true) {
      return { ...result, code: 'REIMBURSEMENT_CONFIRMATION_REQUIRED' };
    }
  }
  return result;
}
