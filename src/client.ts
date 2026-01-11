import type {
  FluxTokensConfig,
  ChatCompletionRequest,
  ChatCompletionResponse,
  ChatCompletionChunk,
  StreamOptions,
  APIErrorResponse,
  ModelInfo,
  Model,
} from './types';

import {
  FluxTokensError,
  AuthenticationError,
  RateLimitError,
  InsufficientBalanceError,
  BadRequestError,
  InternalServerError,
  TimeoutError,
  ConnectionError,
} from './errors';

const DEFAULT_BASE_URL = 'https://api.fluxtokens.io';
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_MAX_RETRIES = 2;

/**
 * Available models with pricing information
 */
export const MODELS: Record<string, ModelInfo> = {
  'gpt-4.1-mini': {
    id: 'gpt-4.1-mini',
    name: 'GPT-4.1 Mini',
    provider: 'OpenAI',
    inputPrice: 0.28,
    outputPrice: 1.12,
    maxTokens: 16384,
    supportsVision: true,
    supportsAudio: false,
    supportsVideo: false,
  },
  'gpt-4.1-nano': {
    id: 'gpt-4.1-nano',
    name: 'GPT-4.1 Nano',
    provider: 'OpenAI',
    inputPrice: 0.07,
    outputPrice: 0.28,
    maxTokens: 16384,
    supportsVision: true,
    supportsAudio: false,
    supportsVideo: false,
  },
  'gemini-2.5-flash': {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    inputPrice: 0.21,
    outputPrice: 1.75,
    maxTokens: 65536,
    supportsVision: true,
    supportsAudio: true,
    supportsVideo: true,
  },
};

/**
 * FluxTokens API Client
 * 
 * @example
 * ```typescript
 * import FluxTokens from 'fluxtokens';
 * 
 * const client = new FluxTokens({ apiKey: 'sk-flux-...' });
 * 
 * const response = await client.chat.completions.create({
 *   model: 'gpt-4.1-mini',
 *   messages: [{ role: 'user', content: 'Hello!' }],
 * });
 * 
 * console.log(response.choices[0].message.content);
 * ```
 */
export class FluxTokens {
  private readonly apiKey: string;
  private readonly baseURL: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly fetchFn: typeof fetch;

  public readonly chat: {
    completions: {
      create: (request: ChatCompletionRequest) => Promise<ChatCompletionResponse>;
      stream: (request: Omit<ChatCompletionRequest, 'stream'>, options?: StreamOptions) => Promise<AsyncIterable<ChatCompletionChunk>>;
    };
  };

  public readonly models: {
    list: () => ModelInfo[];
    get: (model: Model) => ModelInfo | undefined;
  };

  constructor(config: FluxTokensConfig) {
    if (!config.apiKey) {
      throw new Error('API key is required. Get one at https://fluxtokens.io');
    }

    this.apiKey = config.apiKey;
    this.baseURL = config.baseURL || DEFAULT_BASE_URL;
    this.timeout = config.timeout || DEFAULT_TIMEOUT;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.fetchFn = config.fetch || globalThis.fetch;

    if (!this.fetchFn) {
      throw new Error(
        'fetch is not available. Please provide a fetch implementation or use Node.js >= 18.'
      );
    }

    // Bind methods
    this.chat = {
      completions: {
        create: this.createChatCompletion.bind(this),
        stream: this.streamChatCompletion.bind(this),
      },
    };

    this.models = {
      list: () => Object.values(MODELS),
      get: (model: Model) => MODELS[model],
    };
  }

  /**
   * Create a chat completion
   */
  private async createChatCompletion(
    request: ChatCompletionRequest
  ): Promise<ChatCompletionResponse> {
    const response = await this.request<ChatCompletionResponse>(
      '/v1/chat/completions',
      {
        method: 'POST',
        body: JSON.stringify({ ...request, stream: false }),
      }
    );

    return response;
  }

  /**
   * Stream a chat completion
   */
  private async streamChatCompletion(
    request: Omit<ChatCompletionRequest, 'stream'>,
    options?: StreamOptions
  ): Promise<AsyncIterable<ChatCompletionChunk>> {
    const response = await this.rawRequest('/v1/chat/completions', {
      method: 'POST',
      body: JSON.stringify({ ...request, stream: true }),
      signal: options?.signal,
    });

    if (!response.body) {
      throw new FluxTokensError('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';

    const self = this;

    async function* generateChunks(): AsyncIterable<ChatCompletionChunk> {
      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            if (options?.onComplete) {
              options.onComplete({ content: fullContent });
            }
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed === 'data: [DONE]') continue;
            
            if (trimmed.startsWith('data: ')) {
              try {
                const chunk: ChatCompletionChunk = JSON.parse(trimmed.slice(6));
                
                // Accumulate content
                const delta = chunk.choices[0]?.delta?.content;
                if (delta) {
                  fullContent += delta;
                  if (options?.onMessage) {
                    options.onMessage(fullContent);
                  }
                }

                if (options?.onChunk) {
                  options.onChunk(chunk);
                }

                yield chunk;
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      } catch (error) {
        if (options?.onError && error instanceof Error) {
          options.onError(error);
        }
        throw error;
      }
    }

    return generateChunks();
  }

  /**
   * Make a raw HTTP request
   */
  private async rawRequest(
    path: string,
    init: RequestInit
  ): Promise<Response> {
    const url = `${this.baseURL}${path}`;
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string>),
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await this.fetchFn(url, {
        ...init,
        headers,
        signal: init.signal || controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof FluxTokensError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new TimeoutError();
        }
        throw new ConnectionError(error.message);
      }

      throw new FluxTokensError('Unknown error occurred');
    }
  }

  /**
   * Make an HTTP request with retries
   */
  private async request<T>(
    path: string,
    init: RequestInit,
    retries = 0
  ): Promise<T> {
    try {
      const response = await this.rawRequest(path, init);
      return await response.json() as T;
    } catch (error) {
      // Retry on rate limit or server errors
      if (
        retries < this.maxRetries &&
        error instanceof FluxTokensError &&
        (error.status === 429 || (error.status && error.status >= 500))
      ) {
        const delay = Math.min(1000 * Math.pow(2, retries), 10000);
        await this.sleep(delay);
        return this.request<T>(path, init, retries + 1);
      }
      throw error;
    }
  }

  /**
   * Handle error responses
   */
  private async handleErrorResponse(response: Response): Promise<never> {
    let errorData: APIErrorResponse | null = null;
    
    try {
      errorData = await response.json() as APIErrorResponse;
    } catch {
      // Response is not JSON
    }

    const message = errorData?.error?.message || response.statusText || 'Unknown error';

    switch (response.status) {
      case 401:
        throw new AuthenticationError(message);
      case 402:
        throw new InsufficientBalanceError(message);
      case 429:
        const retryAfter = response.headers.get('Retry-After');
        throw new RateLimitError(message, retryAfter ? parseInt(retryAfter) : undefined);
      case 400:
        throw new BadRequestError(
          message,
          errorData?.error?.code,
          errorData?.error?.param
        );
      default:
        if (response.status >= 500) {
          throw new InternalServerError(message);
        }
        throw new FluxTokensError(message, response.status);
    }
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default FluxTokens;
