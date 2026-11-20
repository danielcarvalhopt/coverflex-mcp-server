import { createHash } from 'node:crypto';
import type { CoverflexClient, OutboundRequest } from '../api/client.js';
import { isSecretKey } from './safety.js';

export type WriteClient = Pick<CoverflexClient, 'call'>;
export type ApproveWrite = (prompt: string) => Promise<boolean>;

function reviewValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reviewValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => {
    const recipient = /\b(?:iban|account_number|bank_account)\b/i.test(key);
    const masked = recipient && typeof inner === 'string' && inner.length >= 4 ? `•••• ${inner.slice(-4)}` : '***';
    return [key, isSecretKey(key) ? masked : reviewValue(inner)];
  }));
}

export class ApprovalError extends Error {
  constructor(readonly code: 'APPROVAL_REQUIRED' | 'APPROVAL_DECLINED', message: string) {
    super(message);
    this.name = 'ApprovalError';
  }
}

export function approvalWriter(client: WriteClient, approve?: ApproveWrite): WriteClient {
  const approved = new Set<string>();
  return {
    async call<T>(request: OutboundRequest): Promise<T> {
      if (!approve) throw new ApprovalError('APPROVAL_REQUIRED', 'A trusted MCP client must ask the user to approve this write.');
      const { formFiles, ...details } = request;
      const files = formFiles?.map(({ data, ...file }) => ({
        ...file,
        bytes: data.length,
        sha256: createHash('sha256').update(data).digest('hex'),
      }));
      const digest = createHash('sha256').update(JSON.stringify({ ...details, files })).digest('hex');
      if (!approved.has(digest)) {
        const preview = JSON.stringify(reviewValue({
          method: request.method,
          path: request.path,
          query: request.query,
          body: request.jsonBody,
          fields: request.formFields?.map(({ name, value }) => ({ [name]: value })),
          files,
        }), null, 2);
        if (preview.length > 12_000) throw new ApprovalError('APPROVAL_REQUIRED', 'The write is too large to review. Use Coverflex directly.');
        if (!await approve(`Review this Coverflex write before sending it. Check the amount, currency, recipient and attachments, if present.\n\n${preview}`)) {
          throw new ApprovalError('APPROVAL_DECLINED', 'The write was not approved.');
        }
        approved.add(digest);
      }
      return client.call<T>(request);
    },
  };
}
