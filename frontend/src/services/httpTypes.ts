// src/services/httpTypes.ts

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    request_id?: string;
    details?: unknown;
  } | string;

  // Compatibilidade temporária com respostas atuais do backend.
  erro?: string;
  msg?: string;
  message?: string;
  error_message?: string;
}

export interface ApiErrorOptions {
  status: number;
  code?: string;
  requestId?: string;
  details?: unknown;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details?: unknown;
  // 'cause' é herdado de Error (ES2022+). Não redeclarar para evitar
  // conflito com a propriedade nativa quando target/lib >= ES2022.

  constructor(message: string, options: ApiErrorOptions) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.details = options.details;

    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isTimeout(): boolean {
    return this.status === 408;
  }
}

export function getApiErrorMessage(
  body: unknown,
  fallback = 'Não foi possível concluir a operação.',
): string {
  if (!body || typeof body !== 'object') return fallback;

  const payload = body as ApiErrorBody;

  return (
    (typeof payload.error === 'string' ? payload.error : payload.error?.message) ??
    payload.erro ??
    payload.msg ??
    payload.message ??
    payload.error_message ??
    fallback
  );
}

export function getApiErrorCode(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;

  const payload = body as ApiErrorBody;
  return typeof payload.error === 'string' ? undefined : payload.error?.code;
}

export function getApiRequestId(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;

  const payload = body as ApiErrorBody;
  return typeof payload.error === 'string' ? undefined : payload.error?.request_id;
}