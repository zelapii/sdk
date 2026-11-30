import type { ZelAIErrorBody } from '../models/types.js';

export class ZelAIError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly type?: string;
  readonly apiKeyUrl?: string;
  readonly retryAfter?: number;
  readonly details?: Record<string, unknown>;
  readonly headers?: Headers;
  readonly body?: unknown;

  constructor(message: string, init: {
    status?: number;
    code?: string;
    type?: string;
    apiKeyUrl?: string;
    retryAfter?: number;
    details?: Record<string, unknown>;
    headers?: Headers;
    body?: unknown;
    cause?: unknown;
  } = {}) {
    super(message, init.cause ? { cause: init.cause } : undefined);
    this.name = 'ZelAIError';
    this.status = init.status;
    this.code = init.code;
    this.type = init.type;
    this.apiKeyUrl = init.apiKeyUrl;
    this.retryAfter = init.retryAfter;
    this.details = init.details;
    this.headers = init.headers;
    this.body = init.body;
  }

  static fromResponse(status: number, body: unknown, headers: Headers): ZelAIError {
    const err = (body as ZelAIErrorBody | undefined)?.error;
    const retryAfterHeader = headers.get('retry-after');
    const retryAfter = err?.retry_after ?? (retryAfterHeader ? Number(retryAfterHeader) : undefined);
    const message = err?.message || `ZelAI API request failed with status ${status}`;
    return new ZelAIError(message, {
      status,
      code: err?.code,
      type: err?.type,
      apiKeyUrl: err?.api_key_url,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
      details: err?.details,
      headers,
      body,
    });
  }
}
