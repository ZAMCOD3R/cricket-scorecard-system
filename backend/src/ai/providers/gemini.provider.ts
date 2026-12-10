import { Logger } from '@nestjs/common';
import { AiProvider, AiProviderName, CompletionOptions, CompletionResult } from './ai-provider.interface.js';

export class GeminiProvider implements AiProvider {
  readonly name: AiProviderName = 'gemini';
  private readonly logger = new Logger(GeminiProvider.name);

  constructor(
    private readonly apiKey?: string,
    private readonly model: string = 'gemini-3.8-flash'
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim() !== '' && !this.apiKey.includes('your-'));
  }

  getModelName(): string {
    return this.model;
  }

  async generateCompletion(prompt: string, options?: CompletionOptions): Promise<CompletionResult> {
    if (!this.isConfigured()) {
      throw new Error('Gemini API key is not configured.');
    }

    const timeoutMs = options?.timeoutMs ?? 12000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey!)}`;

    const contents: Array<{ role?: string; parts: Array<{ text: string }> }> = [];

    if (options?.systemPrompt) {
      contents.push({
        role: 'user',
        parts: [{ text: `[System Instruction]\n${options.systemPrompt}` }],
      });
      contents.push({
        role: 'model',
        parts: [{ text: 'Understood. I will strictly follow these instructions.' }],
      });
    }

    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });

    const body = {
      contents,
      generationConfig: {
        temperature: options?.temperature ?? 0.3,
        maxOutputTokens: options?.maxTokens ?? 1024,
      },
    };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        // Redact any accidental apiKey leakage from URL or response body
        const safeError = errorText.replace(new RegExp(this.apiKey!, 'g'), '[REDACTED]');
        throw new Error(`Gemini API failed with status ${response.status}: ${safeError}`);
      }

      const json = (await response.json()) as any;
      const candidate = json.candidates?.[0];
      const part = candidate?.content?.parts?.[0]?.text;

      if (!part || typeof part !== 'string') {
        throw new Error('Gemini returned an empty or invalid response structure.');
      }

      return {
        text: part.trim(),
        provider: this.name,
        model: this.model,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error(`Gemini API request timed out after ${timeoutMs}ms.`);
      }
      const safeMessage = err.message ? err.message.replace(new RegExp(this.apiKey || '', 'g'), '[REDACTED]') : 'Gemini request failed';
      this.logger.warn(`Gemini generation error: ${safeMessage}`);
      throw new Error(safeMessage);
    } finally {
      clearTimeout(timer);
    }
  }
}
