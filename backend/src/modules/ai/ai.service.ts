import Anthropic from '@anthropic-ai/sdk';
import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AiTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Thin wrapper around Claude. Optional: when ANTHROPIC_API_KEY is empty every
 * call returns null and callers fall back to rule-based behaviour.
 * Conversations are never stored and never used for training by this platform.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly client: Anthropic | null;
  private readonly model: string;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('anthropic.apiKey');
    this.model = config.get<string>('anthropic.model') ?? 'claude-opus-5-5';
    this.client = apiKey ? new Anthropic({ apiKey, timeout: 60_000, maxRetries: 2 }) : null;
  }

  get enabled() {
    return this.client !== null;
  }

  async complete(system: string, messages: AiTurn[], opts: { maxTokens?: number; effort?: 'low' | 'medium' } = {}) {
    if (!this.client) return null;
    try {
      const response = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: opts.maxTokens ?? 2000,
        system,
        messages,
        output_config: { effort: opts.effort ?? 'low' },
        // If the model declines a request, the API retries it on a fallback model.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });
      if (response.stop_reason === 'refusal') return null;
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('')
        .trim();
      return text || null;
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) {
        this.logger.warn('AI rate limited; using fallback behaviour.');
      } else if (error instanceof Anthropic.APIError) {
        this.logger.warn(`AI request failed (${error.status}); using fallback behaviour.`);
      } else {
        this.logger.warn('AI request failed; using fallback behaviour.');
      }
      return null;
    }
  }
}

@Global()
@Module({ providers: [AiService], exports: [AiService] })
export class AiModule {}
