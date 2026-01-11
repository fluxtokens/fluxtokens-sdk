/**
 * FluxTokens API Types
 * OpenAI-compatible API with 30% lower costs
 */

// ============================================================================
// Configuration
// ============================================================================

export interface FluxTokensConfig {
  /** Your FluxTokens API key (starts with sk-flux-) */
  apiKey: string;
  /** Base URL for the API (default: https://api.fluxtokens.io) */
  baseURL?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Maximum number of retries (default: 2) */
  maxRetries?: number;
  /** Custom fetch implementation (for Node.js < 18 or custom environments) */
  fetch?: typeof fetch;
}

// ============================================================================
// Models
// ============================================================================

export type Model = 
  | 'gpt-4.1-mini'
  | 'gpt-4.1-nano'
  | 'gemini-2.5-flash'
  | (string & {}); // Allow custom model strings

export interface ModelInfo {
  id: Model;
  name: string;
  provider: 'OpenAI' | 'Google';
  inputPrice: number;  // USD per 1M tokens
  outputPrice: number; // USD per 1M tokens
  maxTokens: number;
  supportsVision: boolean;
  supportsAudio: boolean;
  supportsVideo: boolean;
}

// ============================================================================
// Chat Completions
// ============================================================================

export type Role = 'system' | 'user' | 'assistant' | 'tool';

export interface TextContent {
  type: 'text';
  text: string;
}

export interface ImageURLContent {
  type: 'image_url';
  image_url: {
    url: string;
    detail?: 'auto' | 'low' | 'high';
  };
}

export interface AudioContent {
  type: 'input_audio';
  input_audio: {
    data: string; // Base64 encoded audio
    format: 'wav' | 'mp3' | 'ogg' | 'flac';
  };
}

export interface VideoContent {
  type: 'video_url';
  video_url: {
    url: string;
  };
}

export type MessageContent = string | (TextContent | ImageURLContent | AudioContent | VideoContent)[];

export interface ChatMessage {
  role: Role;
  content: MessageContent;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface Tool {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
}

export interface ChatCompletionRequest {
  /** Model to use for completion */
  model: Model;
  /** Array of messages in the conversation */
  messages: ChatMessage[];
  /** Sampling temperature (0-2, default: 1) */
  temperature?: number;
  /** Maximum tokens to generate (IMPORTANT: use max_tokens, not max_output_tokens) */
  max_tokens?: number;
  /** Nucleus sampling parameter (0-1) */
  top_p?: number;
  /** Top-k sampling parameter */
  top_k?: number;
  /** Frequency penalty (-2 to 2) */
  frequency_penalty?: number;
  /** Presence penalty (-2 to 2) */
  presence_penalty?: number;
  /** Stop sequences */
  stop?: string | string[];
  /** Enable streaming */
  stream?: boolean;
  /** User identifier for abuse detection */
  user?: string;
  /** Tools available to the model */
  tools?: Tool[];
  /** How the model should use tools */
  tool_choice?: 'none' | 'auto' | 'required' | { type: 'function'; function: { name: string } };
}

export interface ChatCompletionChoice {
  index: number;
  message: {
    role: 'assistant';
    content: string | null;
    tool_calls?: ToolCall[];
  };
  finish_reason: 'stop' | 'length' | 'tool_calls' | 'content_filter' | null;
}

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  prompt_tokens_details?: {
    cached_tokens?: number;
    audio_tokens?: number;
  };
  completion_tokens_details?: {
    reasoning_tokens?: number;
    audio_tokens?: number;
    accepted_prediction_tokens?: number;
    rejected_prediction_tokens?: number;
  };
}

export interface ChatCompletionResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage: Usage;
  system_fingerprint?: string;
}

// ============================================================================
// Streaming
// ============================================================================

export interface ChatCompletionChunkChoice {
  index: number;
  delta: {
    role?: 'assistant';
    content?: string;
    tool_calls?: Partial<ToolCall>[];
  };
  finish_reason: 'stop' | 'length' | 'tool_calls' | 'content_filter' | null;
}

export interface ChatCompletionChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: ChatCompletionChunkChoice[];
  usage?: Usage;
}

// ============================================================================
// Errors
// ============================================================================

export interface APIError {
  message: string;
  type: string;
  code: string | null;
  param: string | null;
}

export interface APIErrorResponse {
  error: APIError;
}

// ============================================================================
// Stream Helper Types
// ============================================================================

export interface StreamOptions {
  /** Called for each chunk received */
  onChunk?: (chunk: ChatCompletionChunk) => void;
  /** Called when a complete message is assembled */
  onMessage?: (content: string) => void;
  /** Called when streaming is complete */
  onComplete?: (response: { content: string; usage?: Usage }) => void;
  /** Called on error */
  onError?: (error: Error) => void;
  /** AbortController signal for cancellation */
  signal?: AbortSignal;
}
