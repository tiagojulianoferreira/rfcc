import {
  ApiError,
  getApiErrorCode,
  getApiErrorMessage,
  getApiRequestId,
} from './httpTypes';

const DEFAULT_TIMEOUT_MS = 15_000;
const API_URL = String(
  (import.meta as ImportMeta & {
    env?: Record<string, string | undefined>;
  }).env?.VITE_API_URL ?? 'http://localhost:5000/api',
).replace(/\/+$/, '');

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (API_URL.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${API_URL}${normalizedPath.slice('/api'.length)}`;
  }
  if (!API_URL.endsWith('/api') && !normalizedPath.startsWith('/api/')) {
    return `${API_URL}/api${normalizedPath}`;
  }
  return `${API_URL}${normalizedPath}`;
}

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `rfcc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const prefix = `${encodeURIComponent(name)}=`;
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : undefined;
}

function isJsonResponse(response: Response): boolean {
  return response.headers.get('content-type')?.includes('application/json') ?? false;
}

async function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  if (isJsonResponse(response)) return response.json().catch(() => undefined);
  await response.text().catch(() => undefined);
  return undefined;
}

function toApiError(response: Response, body: unknown): ApiError {
  const fallbackByStatus: Record<number, string> = {
    400: 'Os dados enviados são inválidos.',
    401: 'Sua sessão expirou. Entre novamente.',
    403: 'Você não tem permissão para realizar esta operação.',
    404: 'O recurso solicitado não foi encontrado.',
    409: 'A operação entrou em conflito com outro registro.',
    422: 'Revise os campos informados.',
    429: 'Muitas tentativas. Aguarde alguns instantes.',
    500: 'O servidor encontrou um erro.',
    502: 'O serviço está temporariamente indisponível.',
    503: 'O serviço está temporariamente indisponível.',
  };
  const requestId = response.headers.get('X-Request-ID') ?? getApiRequestId(body);
  return new ApiError(
    getApiErrorMessage(body, fallbackByStatus[response.status] ?? 'Não foi possível concluir a operação.'),
    {
      status: response.status,
      code: getApiErrorCode(body),
      requestId: requestId ?? undefined,
      details:
        body && typeof body === 'object' && 'error' in body
          ? (body as { error?: { details?: unknown } }).error?.details
          : undefined,
    },
  );
}

export interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  skipUnauthorizedHandler?: boolean;
}

/**
 * Executa somente o transporte. A resposta HTTP ainda não é interpretada;
 * isso permite que api.ts preserve os contratos legados de cada endpoint.
 */
export async function requestRaw(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    skipUnauthorizedHandler = false,
    headers,
    signal: externalSignal,
    body,
    ...fetchOptions
  } = options;
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abortFromExternalSignal = () => controller.abort();
  externalSignal?.addEventListener('abort', abortFromExternalSignal, { once: true });

  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'application/json');
  requestHeaders.set('X-Request-ID', createRequestId());
  const method = (fetchOptions.method ?? 'GET').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = getCookieValue('csrf_access_token');
    if (csrfToken) requestHeaders.set('X-CSRF-TOKEN', csrfToken);
  }
  if (body !== undefined && !(body instanceof FormData) && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  try {
    const response = await globalThis.fetch(buildUrl(path), {
      ...fetchOptions,
      body,
      headers: requestHeaders,
      signal: controller.signal,
      credentials: 'include',
    });
    if (response.status === 401 && !skipUnauthorizedHandler) unauthorizedHandler?.();
    return response;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error instanceof DOMException && error.name === 'AbortError')
      || (error instanceof Error && error.name === 'AbortError')) {
      throw new ApiError(
        timedOut ? 'A solicitação demorou mais que o esperado.' : 'A solicitação foi cancelada.',
        {
          status: timedOut ? 408 : 499,
          code: timedOut ? 'REQUEST_TIMEOUT' : 'REQUEST_ABORTED',
          cause: error,
        },
      );
    }
    throw new ApiError('Não foi possível conectar ao servidor.', {
      status: 0,
      code: 'NETWORK_ERROR',
      cause: error,
    });
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromExternalSignal);
  }
}

/** Executa a requisição e transforma respostas HTTP inválidas em ApiError. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await requestRaw(path, options);
  const body = await readResponseBody(response);
  if (!response.ok) {
    throw toApiError(response, body);
  }
  return body as T;
}
