import { setTimeout as sleep } from 'node:timers/promises';

import Anthropic from '@anthropic-ai/sdk';

import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';

export interface LlmRequest {
  /** Trusted instructions. Never put document text here. */
  system: string;
  /** The question and document passages: untrusted. */
  user: string;
  /** JSON Schema the reply must follow. */
  schema: Record<string, unknown>;
}

/** Implement this to add another language model service. */
export interface LlmProvider {
  /** Returns JSON text. Callers must validate it. */
  generateJson(request: LlmRequest): Promise<string>;
}

interface LlmConfig {
  apiKey: string;
  model: string;
}

const OPENAI_URL = 'https://api.openai.com/v1';
/** Google's OpenAI-style endpoint for Gemini models. */
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

const TIMEOUT_MS = 90_000;
/** The service is busy; the same request often works moments later. */
const BUSY_STATUSES = [429, 503];
const RETRY_DELAYS_MS = [1000, 3000, 6000];
/** Includes the model's thinking, so it is much larger than an answer. */
const MAX_TOKENS = 16_000;

class AnthropicLlm implements LlmProvider {
  private readonly client: Anthropic;
  private readonly model: string;

  constructor({ apiKey, model }: LlmConfig) {
    this.client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, baseURL: env.llmBaseUrl });
    this.model = model;
  }

  async generateJson({ system, user, schema }: LlmRequest): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { format: { type: 'json_schema', schema } },
    });
    if (response.stop_reason !== 'end_turn') {
      throw new Error(`The model stopped early: ${response.stop_reason}`);
    }
    return response.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  }
}

/** Any service with an OpenAI-style /chat/completions endpoint. */
class OpenAiCompatibleLlm implements LlmProvider {
  constructor(
    private readonly config: LlmConfig,
    private readonly baseUrl: string,
  ) {}

  async generateJson({ system, user, schema }: LlmRequest): Promise<string> {
    const request = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: 'system',
            content: `${system}\n\nReply only with JSON that follows this schema:\n${JSON.stringify(schema)}`,
          },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
      }),
    };
    const url = `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    // One limit for all attempts together.
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let response = await fetch(url, { ...request, signal });
    for (const delay of RETRY_DELAYS_MS) {
      if (!BUSY_STATUSES.includes(response.status)) break;
      await sleep(delay);
      response = await fetch(url, { ...request, signal });
    }
    if (!response.ok) throw new Error(`The model service returned HTTP ${response.status}`);

    const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('The model service returned no text');
    return content;
  }
}

export function getLlmProvider(): LlmProvider {
  const { llmApiKey: apiKey, llmModel: model } = env;
  if (!apiKey || !model) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI answers are not configured yet');
  }
  const config = { apiKey, model };
  switch (env.llmProvider) {
    case 'anthropic':
      return new AnthropicLlm(config);
    case 'google':
      return new OpenAiCompatibleLlm(config, env.llmBaseUrl ?? GEMINI_URL);
    case 'openai-compatible':
      return new OpenAiCompatibleLlm(config, env.llmBaseUrl ?? OPENAI_URL);
  }
}
