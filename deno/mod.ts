export { ZelAI } from "./src/client.ts";
export { ZelAIError } from "./src/errors.ts";
export { parseSSE } from "./src/stream.ts";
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
} from "./src/types.ts";

import { ZelAI } from "./src/client.ts";
export default ZelAI;
