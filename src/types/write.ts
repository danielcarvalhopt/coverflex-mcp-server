/**
 * Types for write operations with SCA support
 */

export interface SCAChallengeResponse {
  requiresSCA: true;
  operationId: string;
  channel: string;
  message: string;
}

export interface SCAPendingOperation {
  operationId: string;
  method: string;
  path: string;
  body?: unknown;
  files?: Array<{ fieldName: string; file: Buffer; filename: string }>;
  expiresAt: number;
}

export interface WriteToolResult {
  success: boolean;
  data?: unknown;
  scaRequired?: SCAChallengeResponse;
  dryRun?: {
    method: string;
    path: string;
    body?: unknown;
    files?: Array<{ fieldName: string; filename: string; size: number }>;
    warning?: string;
  };
  error?: string;
}

export interface ReimbursementCreateParams {
  category: string;
  amount: number;
  purchasedAt: string; // ISO date
  description: string;
  invoiceFiles: string[]; // File paths or base64
  vatAmount?: number;
  invoiceNumber?: string;
  fiscalYear?: number;
  beneficiaryPersonId?: string;
  educationLevel?: string;
  budgetEmployeeId?: string;
  reimbursableItemId?: string;
  customFields?: Record<string, unknown>;
  confirm?: boolean;
}

export interface ReimbursementUpdateParams {
  category: string;
  id: string;
  amount?: number;
  purchasedAt?: string;
  description?: string;
  vatAmount?: number;
  invoiceNumber?: string;
  fiscalYear?: number;
  beneficiaryPersonId?: string;
  educationLevel?: string;
  budgetEmployeeId?: string;
  reimbursableItemId?: string;
  customFields?: Record<string, unknown;
  supportFiles?: string[];
  confirmReimbursementCreation?: boolean;
  confirm?: boolean;
}
