import { ZelAI } from './client.js';
import { ZelAIError } from './errors.js';
import { Guardrails, type GuardrailResult } from './guardrails.js';

export interface WorkerEnv {
  ZELAI_API_KEY?: string;
  ZELAI_BASE_URL?: string;
  WORKER_AUTH_TOKEN?: string;
  WORKER_ALLOWED_MODELS?: string;
  [key: string]: unknown;
}

export interface WorkerAuthContext {
  request: Request;
  env: WorkerEnv;
  token?: string;
}

export interface WorkerHooks {
  beforeRequest?: (req: Request, body: unknown, env: WorkerEnv) => Promise<void> | void;
  afterResponse?: (response: Response, env: WorkerEnv) => Promise<Response | void> | void;
  onError?: (error: unknown, req: Request, env: WorkerEnv) => Promise<Response | void> | void;
}

export interface CreateZelAIWorkerOptions {
  basePath?: string;
  client?: ZelAI;
  getClient?: (env: WorkerEnv) => ZelAI;
  guardrails?: Guardrails | false;
  cors?: boolean | CorsOptions;
  authenticate?: (ctx: WorkerAuthContext) => Promise<boolean> | boolean;
  allowEndpoints?: string[];
  exposeErrors?: boolean;
  hooks?: WorkerHooks;
}

export interface CorsOptions {
  origin?: string;
  allowHeaders?: string;
  allowMethods?: string;
  maxAge?: number;
}

const DEFAULT_ALLOWED_ENDPOINTS = [
  '/chat/completions',
  '/responses',
  '/messages',
  '/models',
  '/systemone',
  '/images/generations',
  '/images/edits',
  '/videos/generations',
  '/audio/speech',
  '/audio/transcriptions',
  '/audio/translations',
];

export function createZelAIWorker(options: CreateZelAIWorkerOptions = {}) {
  const basePath = normalizePath(options.basePath ?? '/v1');
  const guardrails = options.guardrails === false ? undefined : options.guardrails ?? new Guardrails({ detectPromptInjection: true, detectPII: false });
  const allowed = new Set((options.allowEndpoints ?? DEFAULT_ALLOWED_ENDPOINTS).map(normalizeEndpoint));

  return {
    async fetch(request: Request, env: WorkerEnv = {}, _ctx?: unknown): Promise<Response> {
      const cors = corsHeaders(options.cors);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

      try {
        const url = new URL(request.url);
        if (!url.pathname.startsWith(basePath)) {
          return json({ error: { message: 'Not found', type: 'not_found_error', code: 'not_found' } }, 404, cors);
        }
        const endpoint = normalizeEndpoint(url.pathname.slice(basePath.length) || '/');
        if (endpoint === '/health') return json({ ok: true }, 200, cors);
        if (!allowed.has(endpoint)) {
          return json({ error: { message: `Endpoint not allowed: ${endpoint}`, type: 'invalid_request_error', code: 'endpoint_not_allowed' } }, 404, cors);
        }

        const authToken = getBearer(request);
        if (options.authenticate) {
          const ok = await options.authenticate({ request, env, token: authToken });
          if (!ok) return json({ error: { message: 'Unauthorized', type: 'authentication_error', code: 'unauthorized' } }, 401, cors);
        } else if (env.WORKER_AUTH_TOKEN) {
          if (authToken !== env.WORKER_AUTH_TOKEN) {
            return json({ error: { message: 'Unauthorized', type: 'authentication_error', code: 'unauthorized' } }, 401, cors);
          }
        }

        const method = request.method.toUpperCase();
        if (method !== 'GET' && method !== 'POST') {
          return json({ error: { message: 'Method not allowed', type: 'invalid_request_error', code: 'method_not_allowed' } }, 405, cors);
        }

        let body: unknown = undefined;
        if (method !== 'GET') {
          body = await parseBody(request);
        }

        await options.hooks?.beforeRequest?.(request, body, env);

        let guardrailResult: GuardrailResult | undefined;
        if (guardrails) {
          guardrailResult = await guardrails.evaluate({ endpoint, body, headers: request.headers }, { request, ip: request.headers.get('cf-connecting-ip') ?? undefined });
          if (!guardrailResult.ok) return guardrailErrorResponse(guardrailResult, cors);
          body = guardrailResult.sanitized ?? body;
        }

        const client = resolveClient(options, env);
        const upstreamHeaders = pickUpstreamHeaders(request.headers);
        const response = await dispatch(client, endpoint, method, body, upstreamHeaders, url.searchParams);

        const finalResponse = applyCors(response, cors);
        const hooked = await options.hooks?.afterResponse?.(finalResponse, env);
        return hooked ?? finalResponse;
      } catch (err) {
        const hooked = await options.hooks?.onError?.(err, request, env);
        if (hooked) return applyCors(hooked, cors);
        return errorResponse(err, cors, options.exposeErrors ?? false);
      }
    },
  };
}

function resolveClient(options: CreateZelAIWorkerOptions, env: WorkerEnv): ZelAI {
  if (options.getClient) return options.getClient(env);
  if (options.client) return options.client;
  return new ZelAI({ apiKey: env.ZELAI_API_KEY, baseURL: env.ZELAI_BASE_URL });
}

async function dispatch(client: ZelAI, endpoint: string, method: string, body: unknown, headers: Record<string, string>, search: URLSearchParams): Promise<Response> {
  const opts = { headers };
  if (endpoint === '/models' && method === 'GET') return json(await client.models.list(opts));
  const m = endpoint.match(/^\/models\/(.+)$/);
  if (m && method === 'GET') return json(await client.models.retrieve(decodeURIComponent(m[1]!), opts));

  if (method !== 'POST') return json({ error: { message: 'Method not allowed', type: 'invalid_request_error', code: 'method_not_allowed' } }, 405);
  const payload = (body ?? {}) as Record<string, unknown>;

  switch (endpoint) {
    case '/chat/completions': {
      if (payload.stream === true) {
        const stream = await client.chat.completions.create(payload as any, opts);
        return sseResponse(stream as AsyncGenerator<unknown>);
      }
      return json(await client.chat.completions.create(payload as any, opts));
    }
    case '/responses': return json(await client.responses.create(payload, opts));
    case '/messages': return json(await client.messages.create(payload, opts));
    case '/systemone': return json(await client.systemOne.create(payload as any, opts));
    case '/images/generations': return json(await client.images.generate(payload as any, opts));
    case '/images/edits': return json(await client.images.edit(payload as any, opts));
    case '/videos/generations': return json(await client.videos.generate(payload as any, opts));
    case '/audio/speech': {
      const ab = await client.audio.speech.create(payload as any, opts);
      return new Response(ab, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
    }
    case '/audio/transcriptions': return json(await client.audio.transcriptions.create(payload as any, opts));
    case '/audio/translations': return json(await client.audio.translations.create(payload as any, opts));
    default:
      return json({ error: { message: `Endpoint not implemented: ${endpoint}`, type: 'invalid_request_error', code: 'endpoint_not_implemented' } }, 404);
  }
}

function sseResponse(stream: AsyncGenerator<unknown>): Response {
  const encoder = new TextEncoder();
  const rs = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'stream_error';
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: { message: msg } })}\n\n`));
        controller.close();
      }
    },
  });
  return new Response(rs, { status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' } });
}

async function parseBody(request: Request): Promise<unknown> {
  const ct = request.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    const text = await request.text();
    if (!text) return undefined;
    try { return JSON.parse(text); } catch { throw new ZelAIError('Invalid JSON body', { status: 400, code: 'invalid_json', type: 'invalid_request_error' }); }
  }
  try { return await request.json(); }
  catch (e) { throw new ZelAIError('Invalid JSON body', { status: 400, code: 'invalid_json', type: 'invalid_request_error', cause: e }); }
}

function pickUpstreamHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of headers.entries()) {
    const lk = k.toLowerCase();
    if (lk === 'authorization' || lk.startsWith('x-') || lk === 'user-agent') out[k] = v;
  }
  return out;
}

function getBearer(request: Request): string | undefined {
  const h = request.headers.get('authorization');
  if (!h) return undefined;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1];
}

function corsHeaders(cors: CreateZelAIWorkerOptions['cors']): Record<string, string> {
  if (cors === false) return {};
  const c = typeof cors === 'object' ? cors : {};
  return {
    'Access-Control-Allow-Origin': c.origin ?? '*',
    'Access-Control-Allow-Methods': c.allowMethods ?? 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': c.allowHeaders ?? 'Content-Type,Authorization,X-Requested-With',
    'Access-Control-Max-Age': String(c.maxAge ?? 86400),
  };
}

function applyCors(response: Response, cors: Record<string, string>): Response {
  if (!Object.keys(cors).length) return response;
  const h = new Headers(response.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: h });
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

function errorResponse(err: unknown, cors: Record<string, string>, expose: boolean): Response {
  if (err instanceof ZelAIError) {
    const status = err.status ?? 500;
    const body = {
      error: {
        message: err.message,
        type: err.type ?? (status >= 500 ? 'api_error' : 'invalid_request_error'),
        code: err.code,
        api_key_url: err.apiKeyUrl,
        retry_after: err.retryAfter,
        details: err.details,
        ...(expose ? { cause: err.cause instanceof Error ? err.cause.message : undefined } : {}),
      },
    };
    return json(body, status, cors);
  }
  const message = expose && err instanceof Error ? err.message : 'Internal server error';
  return json({ error: { message, type: 'api_error', code: 'internal_error' } }, 500, cors);
}

function guardrailErrorResponse(result: GuardrailResult, cors: Record<string, string>): Response {
  return json({ error: { message: 'Request blocked by guardrails', type: 'safety_error', code: 'guardrail_blocked', details: { violations: result.violations } } }, 400, cors);
}

function normalizePath(p: string): string { return '/' + p.replace(/^\/+|\/+$/g, ''); }
function normalizeEndpoint(p: string): string { return '/' + p.replace(/^\/+|\/+$/g, ''); }
