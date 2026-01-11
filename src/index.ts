/**
 * FluxTokens SDK
 * 
 * Official SDK for the FluxTokens API - Access GPT-4.1, Gemini 2.5 and more
 * at 30% lower cost than competitors.
 * 
 * @example
 * ```typescript
 * import FluxTokens from 'fluxtokens';
 * 
 * const client = new FluxTokens({ apiKey: 'sk-flux-...' });
 * 
 * // Simple chat completion
 * const response = await client.chat.completions.create({
 *   model: 'gpt-4.1-mini',
 *   messages: [{ role: 'user', content: 'Hello!' }],
 * });
 * 
 * console.log(response.choices[0].message.content);
 * 
 * // Streaming
 * const stream = await client.chat.completions.stream({
 *   model: 'gemini-2.5-flash',
 *   messages: [{ role: 'user', content: 'Tell me a story' }],
 * });
 * 
 * for await (const chunk of stream) {
 *   process.stdout.write(chunk.choices[0]?.delta?.content || '');
 * }
 * ```
 * 
 * @packageDocumentation
 */

// Main client
export { FluxTokens, FluxTokens as default, MODELS } from './client';

// Types
export type {
  FluxTokensConfig,
  Model,
  ModelInfo,
  Role,
  ChatMessage,
  MessageContent,
  TextContent,
  ImageURLContent,
  AudioContent,
  VideoContent,
  ChatCompletionRequest,
  ChatCompletionResponse,
  ChatCompletionChoice,
  ChatCompletionChunk,
  ChatCompletionChunkChoice,
  Usage,
  Tool,
  ToolCall,
  StreamOptions,
  APIError,
  APIErrorResponse,
} from './types';

// Errors
export {
  FluxTokensError,
  AuthenticationError,
  RateLimitError,
  InsufficientBalanceError,
  BadRequestError,
  InternalServerError,
  TimeoutError,
  ConnectionError,
} from './errors';
