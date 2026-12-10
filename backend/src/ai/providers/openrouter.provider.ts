import { Logger } from '@nestjs/common';
import { AiProvider, AiProviderName, CompletionOptions, CompletionResult } from './ai-provider.interface.js';

export class OpenRouterProvider implements AiProvider {
  readonly name: AiProviderName = 'openrouter';
  private readonly logger = new Logger(OpenRouterProvider.name);

  constructor(
    private readonly apiKey?: string,
    private readonly model: string = 'meta-llama/llama-3.3-70b-instruct'
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim() !== '' && !this.apiKey.includes('your-'));
  }

  getModelName(): string {
    return this.model;
  }

  async generateCompletion(prompt: string, options?: CompletionOptions): Promise<CompletionResult> {
    if (!this.isConfigured()) {
      throw new Error('OpenRouter API key is not configured.');
    }

    const timeoutMs = options?.timeoutMs ?? 14000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

    if (options?.systemPrompt) {
      messages.push({
        role: 'system',
        content: options.systemPrompt,
      });
    }

    messages.push({
      role: 'user',
      content: prompt,
    });

    const body = {
      model: this.model,
      messages,
      temperature: options?.temperature ?? 0.3,
      max_tokens: options?.maxTokens ?? 1024,
    };

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://cricket-scorecard-system.local',
          'X-Title': 'Cricket Scorecard Intelligence Suite',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        const safeError = errorText.replace(new RegExp(this.apiKey!, 'g'), '[REDACTED]');
        throw new Error(`OpenRouter API failed with status ${response.status}: ${safeError}`);
      }

      const json = (await response.json()) as any;
      const content = json.choices?.[0]?.message?.content;

      if (!content || typeof content !== 'string') {
        throw new Error('OpenRouter returned an empty or invalid response structure.');
      }

      return {
        text: content.trim(),
        provider: this.name,
        model: this.model,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error(`OpenRouter API request timed out after ${timeoutMs}ms.`);
      }
      const safeMessage = err.message ? err.message.replace(new RegExp(this.apiKey || '', 'g'), '[REDACTED]') : 'OpenRouter request failed';
      this.logger.warn(`OpenRouter generation error: ${safeMessage}`);
      throw new Error(safeMessage);
    } finally {
      clearTimeout(timer);
    }
  }
}
