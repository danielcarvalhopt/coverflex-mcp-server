import { CoverflexSCARequiredError } from '../api/client.js';
import type { ScaRequiredResult } from '../types/write.js';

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
