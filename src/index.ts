export { ZelAI } from './client.js';
export { ZelAIError } from './errors.js';
export { parseSSE } from './stream.js';
export type {
  AudioSpeechParams,
  AudioTranscriptionParams,
  AudioTranslationParams,
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionChoice,
  ChatCompletionCreateParams,
  ChatMessage,
  ChatRole,
  ImageEditParams,
  ImageGenerationParams,
  JsonObject,
  JsonValue,
  Model,
  ModelList,
  ModelPricing,
  RequestOptions,
  SystemOneCreateParams,
  SystemOneQuestion,
  VideoGenerationParams,
  ZelAIClientOptions,
  ZelAIErrorBody,
} from './types.js';

import { ZelAI } from './client.js';
export default ZelAI;
