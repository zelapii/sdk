import { ZelAIError } from '../lib/errors.js';
import { parseSSE } from '../lib/stream.js';
import type {
  AccountCredit,
  AccountKey,
  AccountKeyCreateParams,
  AccountKeyList,
  AccountLogs,
  AccountTemplate,
  AccountTemplateCreateParams,
  AccountTemplateList,
  AudioSpeechParams,
  AudioTranscriptionParams,
  AudioTranslationParams,
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ImageEditParams,
  ImageGenerationParams,
  ModelList,
  RequestOptions,
  SystemOneCreateParams,
  VideoGenerationParams,
  ZelAIClientOptions,
} from '../models/types.js';

const DEFAULT_BASE_URL = 'https://zelapi.eu.cc/v1';
const DEFAULT_TIMEOUT_MS = 60_000;

export class ZelAI {
  readonly apiKey?: string;
  readonly baseURL: string;
  readonly timeoutMs: number;
  readonly fetchImpl: typeof fetch;
  readonly defaultHeaders: Record<string, string>;

  readonly models: ModelsResource;
  readonly chat: ChatResource;
  readonly responses: ResponsesResource;
  readonly messages: MessagesResource;
  readonly systemOne: SystemOneResource;
  readonly images: ImagesResource;
  readonly videos: VideosResource;
  readonly audio: AudioResource;
  readonly account: AccountResource;

  constructor(options: ZelAIClientOptions = {}) {
    this.apiKey = options.apiKey ?? readEnvApiKey();
    this.baseURL = normalizeBaseURL(options.baseURL ?? DEFAULT_BASE_URL);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    if (!this.fetchImpl) throw new ZelAIError('No fetch implementation found. Use Node 18+ or pass options.fetch.');
    this.defaultHeaders = { ...options.defaultHeaders };

    this.models = new ModelsResource(this);
    this.chat = new ChatResource(this);
    this.responses = new ResponsesResource(this);
    this.messages = new MessagesResource(this);
    this.systemOne = new SystemOneResource(this);
    this.images = new ImagesResource(this);
    this.videos = new VideosResource(this);
    this.audio = new AudioResource(this);
    this.account = new AccountResource(this);
  }

  async request<T>(path: string, init: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined>;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
    raw?: boolean;
  } = {}): Promise<T> {
    const url = buildURL(this.baseURL, path, init.query);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...this.defaultHeaders,
      ...init.headers,
    };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    const hasBody = init.body !== undefined;
    if (hasBody && !hasHeader(headers, 'content-type')) headers['Content-Type'] = 'application/json';

    const { signal, cleanup } = mergeSignals(init.signal, init.timeoutMs ?? this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        method: init.method ?? (hasBody ? 'POST' : 'GET'),
        headers,
        body: hasBody ? JSON.stringify(init.body) : undefined,
        signal,
      });
      if (!response.ok) throw ZelAIError.fromResponse(response.status, await safeBody(response), response.headers);
      if (init.raw) return response as T;
      if (response.status === 204) return undefined as T;
      return await parseResponseBody<T>(response);
    } catch (err) {
      throw toZelAIError(err);
    } finally {
      cleanup();
    }
  }

  async requestStream<T>(path: string, init: {
    body?: unknown;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}): Promise<AsyncGenerator<T>> {
    const response = await this.request<Response>(path, {
      method: 'POST',
      body: init.body,
      headers: { Accept: 'text/event-stream', ...init.headers },
      signal: init.signal,
      timeoutMs: init.timeoutMs,
      raw: true,
    });
    return parseSSE<T>(response);
  }
}

export class ModelsResource {
  constructor(private readonly client: ZelAI) {}
  list(options?: RequestOptions): Promise<ModelList> {
    return this.client.request<ModelList>('/models', { method: 'GET', ...options });
  }
  retrieve(model: string, options?: RequestOptions): Promise<unknown> {
    return this.client.request(`/models/${encodeURIComponent(model)}`, { method: 'GET', ...options });
  }
}

export class ChatCompletionsResource {
  constructor(private readonly client: ZelAI) {}
  create(params: ChatCompletionCreateParams & { stream: true }, options?: RequestOptions): Promise<AsyncGenerator<ChatCompletionChunk>>;
  create(params: ChatCompletionCreateParams & { stream?: false }, options?: RequestOptions): Promise<ChatCompletion>;
  create(params: ChatCompletionCreateParams, options?: RequestOptions): Promise<ChatCompletion | AsyncGenerator<ChatCompletionChunk>>;
  create(params: ChatCompletionCreateParams, options?: RequestOptions) {
    if (params.stream) {
      return this.client.requestStream<ChatCompletionChunk>('/chat/completions', { body: params, ...options });
    }
    return this.client.request<ChatCompletion>('/chat/completions', { method: 'POST', body: params, ...options });
  }
}

export class ChatResource {
  readonly completions: ChatCompletionsResource;
  constructor(client: ZelAI) {
    this.completions = new ChatCompletionsResource(client);
  }
}

export class ResponsesResource {
  constructor(private readonly client: ZelAI) {}
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/responses', { method: 'POST', body: params, ...options });
  }
}

export class MessagesResource {
  constructor(private readonly client: ZelAI) {}
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/messages', { method: 'POST', body: params, ...options });
  }
}

export class SystemOneResource {
  constructor(private readonly client: ZelAI) {}
  create(params: SystemOneCreateParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/systemone', { method: 'POST', body: params, ...options });
  }
}

export class ImagesResource {
  constructor(private readonly client: ZelAI) {}
  generate(params: ImageGenerationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/images/generations', { method: 'POST', body: params, ...options });
  }
  edit(params: ImageEditParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/images/edits', { method: 'POST', body: params, ...options });
  }
}

export class VideosResource {
  constructor(private readonly client: ZelAI) {}
  generate(params: VideoGenerationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/videos/generations', { method: 'POST', body: params, ...options });
  }
}

export class AudioResource {
  readonly speech: AudioSpeechResource;
  readonly transcriptions: AudioTranscriptionsResource;
  readonly translations: AudioTranslationsResource;
  constructor(client: ZelAI) {
    this.speech = new AudioSpeechResource(client);
    this.transcriptions = new AudioTranscriptionsResource(client);
    this.translations = new AudioTranslationsResource(client);
  }
}

export class AudioSpeechResource {
  constructor(private readonly client: ZelAI) {}
  async create(params: AudioSpeechParams, options?: RequestOptions): Promise<ArrayBuffer> {
    const response = await this.client.request<Response>('/audio/speech', { method: 'POST', body: params, raw: true, ...options });
    try {
      return await response.arrayBuffer();
    } catch (err) {
      throw toZelAIError(err, 'Failed to read audio response');
    }
  }
}

export class AudioTranscriptionsResource {
  constructor(private readonly client: ZelAI) {}
  create(params: AudioTranscriptionParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/audio/transcriptions', { method: 'POST', body: params, ...options });
  }
}

export class AudioTranslationsResource {
  constructor(private readonly client: ZelAI) {}
  create(params: AudioTranslationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request('/audio/translations', { method: 'POST', body: params, ...options });
  }
}

function normalizeBaseURL(baseURL: string): string {
  return baseURL.replace(/\/+$/, '');
}



export class AccountResource {
  readonly keys: AccountKeysResource;
  readonly templates: AccountTemplatesResource;
  constructor(private readonly client: ZelAI) {
    this.keys = new AccountKeysResource(client);
    this.templates = new AccountTemplatesResource(client);
  }

  credit(query?: { limit?: number }, options?: RequestOptions): Promise<AccountCredit> {
    return this.client.request<AccountCredit>('/account/credit', { method: 'GET', query: query as any, ...options });
  }

  logs(query?: { days?: number; limit?: number; offset?: number; model?: string; status?: string; sort?: string; order?: string }, options?: RequestOptions): Promise<AccountLogs> {
    return this.client.request<AccountLogs>('/account/logs', { method: 'GET', query: query as any, ...options });
  }
}

export class AccountKeysResource {
  constructor(private readonly client: ZelAI) {}
  create(params: AccountKeyCreateParams, options?: RequestOptions): Promise<AccountKey> {
    return this.client.request<AccountKey>('/account/keys', { method: 'POST', body: params, ...options });
  }
  list(query?: { workspace?: string }, options?: RequestOptions): Promise<AccountKeyList | AccountKey[]> {
    return this.client.request('/account/keys', { method: 'GET', query: query as any, ...options });
  }
  revoke(id: string, options?: RequestOptions): Promise<unknown> {
    return this.client.request(`/account/keys/${encodeURIComponent(id)}`, { method: 'DELETE', query: { action: 'revoke' }, ...options });
  }
  delete(id: string, options?: RequestOptions): Promise<unknown> {
    return this.client.request(`/account/keys/${encodeURIComponent(id)}`, { method: 'DELETE', query: { action: 'delete' }, ...options });
  }
}

export class AccountTemplatesResource {
  constructor(private readonly client: ZelAI) {}
  create(params: AccountTemplateCreateParams, options?: RequestOptions): Promise<AccountTemplate> {
    return this.client.request<AccountTemplate>('/account/templates', { method: 'POST', body: params, ...options });
  }
  list(options?: RequestOptions): Promise<AccountTemplateList | AccountTemplate[]> {
    return this.client.request('/account/templates', { method: 'GET', ...options });
  }
}

function buildURL(baseURL: string, path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(baseURL + (path.startsWith('/') ? path : `/${path}`));
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase();
  return Object.keys(headers).some(k => k.toLowerCase() === lower);
}

async function safeBody(response: Response): Promise<unknown> {
  const ct = response.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { return await response.json(); } catch { return await safeText(response); }
  }
  return await safeText(response);
}

async function safeText(response: Response): Promise<string | undefined> {
  try { return await response.text(); } catch { return undefined; }
}

async function parseResponseBody<T>(response: Response): Promise<T> {
  const ct = response.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { return await response.json() as T; }
    catch (err) { throw new ZelAIError('Failed to parse JSON response', { status: response.status, headers: response.headers, cause: err }); }
  }
  try { return await response.text() as T; }
  catch (err) { throw new ZelAIError('Failed to read response body', { status: response.status, headers: response.headers, cause: err }); }
}

function mergeSignals(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err.message === 'timeout');
}

function toZelAIError(err: unknown, fallback = 'Request failed'): ZelAIError {
  if (err instanceof ZelAIError) return err;
  if (isAbortError(err)) return new ZelAIError('Request timed out or was aborted', { cause: err });
  return new ZelAIError(err instanceof Error ? err.message : fallback, { cause: err });
}

function readEnvApiKey(): string | undefined {
  const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.ZELAI_API_KEY;
}
