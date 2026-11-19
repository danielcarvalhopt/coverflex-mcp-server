/**
 * SCA (Strong Customer Authentication) manager
 * Handles SCA challenges, OTP submission, and operation retry
 */

import { SCAPendingOperation, SCAChallengeResponse } from '../types/write.js';

export class SCAManager {
  private pendingOperations: Map<string, SCAPendingOperation> = new Map();
  private scaTokens: Map<string, string> = new Map();
  private readonly OPERATION_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Parse SCA challenge from 401/429 response
   */
  parseSCAChallenge(wwwAuthHeader: string | null, response: Response): SCAChallengeResponse | null {
    if (!wwwAuthHeader || !wwwAuthHeader.startsWith('SCA ')) {
      return null;
    }

    // Parse "SCA claim=..." header
    const claimMatch = wwwAuthHeader.match(/claim=([a-f0-9-]+)/);
    if (!claimMatch) {
      return null;
    }

    const operationId = claimMatch[1];
    
    return {
      requiresSCA: true,
      operationId,
      channel: 'sms', // Default, could be parsed from header
      message: `SCA required for this operation. Use coverflex_sca_submit_otp with operation_id: ${operationId}`
    };
  }

  /**
   * Store a pending operation for later retry after SCA
   */
  storePendingOperation(
    operationId: string,
    method: string,
    path: string,
    body?: unknown,
    files?: Array<{ fieldName: string; file: Buffer; filename: string }>
  ): void {
    this.pendingOperations.set(operationId, {
      operationId,
      method,
      path,
      body,
      files,
      expiresAt: Date.now() + this.OPERATION_TTL
    });

    // Clean up expired operations
    this.cleanupExpiredOperations();
  }

  /**
   * Get a pending operation
   */
  getPendingOperation(operationId: string): SCAPendingOperation | null {
    const op = this.pendingOperations.get(operationId);
    if (!op) {
      return null;
    }

    if (Date.now() > op.expiresAt) {
      this.pendingOperations.delete(operationId);
      return null;
    }

    return op;
  }

  /**
   * Store SCA token after successful authentication
   */
  storeSCAToken(operationId: string, token: string): void {
    this.scaTokens.set(operationId, token);
  }

  /**
   * Get SCA token for an operation
   */
  getSCAToken(operationId: string): string | null {
    return this.scaTokens.get(operationId) || null;
  }

  /**
   * Clear operation after completion
   */
  clearOperation(operationId: string): void {
    this.pendingOperations.delete(operationId);
    this.scaTokens.delete(operationId);
  }

  /**
   * Clean up expired operations
   */
  private cleanupExpiredOperations(): void {
    const now = Date.now();
    for (const [id, op] of this.pendingOperations.entries()) {
      if (now > op.expiresAt) {
        this.pendingOperations.delete(id);
        this.scaTokens.delete(id);
      }
    }
  }
}
