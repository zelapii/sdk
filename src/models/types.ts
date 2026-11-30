export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
export interface JsonObject { [key: string]: JsonValue | undefined }

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface ZelAIClientOptions {
  apiKey?: string;
  baseURL?: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
  defaultHeaders?: Record<string, string>;
}

export interface ModelPricing {
  input?: number;
  output?: number;
  cached?: number;
  reasoning?: number;
  cache_creation?: number;
  [key: string]: number | undefined;
}

export interface Model {
  id: string;
  object: 'model';
  created?: number;
  owned_by?: string;
  requires_api_key?: boolean;
  flagship?: boolean;
  pricing?: ModelPricing;
  context_window?: number;
  [key: string]: unknown;
}

export interface ModelList {
  object: 'list';
  data: Model[];
}

export type ChatRole = 'system' | 'user' | 'assistant' | 'tool' | 'developer';

export interface ChatMessage {
  role: ChatRole;
  content: string | null | Array<Record<string, unknown>>;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ChatCompletionCreateParams {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  tools?: Array<Record<string, unknown>>;
  tool_choice?: unknown;
  response_format?: unknown;
  stop?: string | string[];
  [key: string]: unknown;
}

export interface ChatCompletionChoice {
  index: number;
  message?: ChatMessage;
  delta?: Partial<ChatMessage> & { content?: string | null };
  finish_reason?: string | null;
  logprobs?: unknown;
  [key: string]: unknown;
}

export interface ChatCompletion {
  id?: string;
  object?: string;
  created?: number;
  model?: string;
  choices: ChatCompletionChoice[];
  usage?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ChatCompletionChunk extends ChatCompletion {
  object: 'chat.completion.chunk' | string;
}

export interface ZelAIErrorBody {
  error?: {
    type?: string;
    code?: string;
    message?: string;
    api_key_url?: string;
    retry_after?: number;
    details?: Record<string, unknown>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface SystemOneQuestion {
  type: 'noul' | 'choice' | 'score';
  instructions: string;
  criteria: Record<string, string> | string[];
}

export interface SystemOneCreateParams {
  model: string;
  state: string;
  questions: Record<string, SystemOneQuestion>;
  [key: string]: unknown;
}

export interface ImageGenerationParams {
  model: string;
  prompt: string;
  size?: string;
  quality?: string;
  n?: number;
  [key: string]: unknown;
}

export interface ImageEditParams {
  model: string;
  image: string;
  prompt: string;
  [key: string]: unknown;
}

export interface VideoGenerationParams {
  model: string;
  prompt: string;
  duration?: number;
  [key: string]: unknown;
}

export interface AudioSpeechParams {
  model: string;
  input: string;
  voice: string;
  response_format?: string;
  [key: string]: unknown;
}

export interface AudioTranscriptionParams {
  model: string;
  file: string;
  [key: string]: unknown;
}

export interface AudioTranslationParams {
  model: string;
  file: string;
  [key: string]: unknown;
}


export interface AccountKeyCreateParams {
  name: string;
  permission?: 'full' | 'read' | string;
  expiresAt?: string;
  workspace?: string;
  [key: string]: unknown;
}

export interface AccountKey {
  id?: string;
  name?: string;
  key?: string;
  permission?: string;
  expiresAt?: string | null;
  workspace?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AccountKeyList {
  data?: AccountKey[];
  keys?: AccountKey[];
  [key: string]: unknown;
}

export interface AccountCredit {
  balance?: number;
  currency?: string;
  ledger?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface AccountLogItem {
  id?: string;
  model?: string;
  status?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AccountLogs {
  data?: AccountLogItem[];
  logs?: AccountLogItem[];
  [key: string]: unknown;
}

export interface AccountTemplateCreateParams {
  name: string;
  description?: string;
  instructions?: string;
  template?: string;
  [key: string]: unknown;
}

export interface AccountTemplate {
  id?: string;
  name?: string;
  description?: string;
  instructions?: string;
  template?: string;
  [key: string]: unknown;
}

export interface AccountTemplateList {
  data?: AccountTemplate[];
  templates?: AccountTemplate[];
  [key: string]: unknown;
}
