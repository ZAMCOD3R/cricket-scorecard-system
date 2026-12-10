import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiProvider,
  AiProviderName,
  CompletionOptions,
  CompletionResult,
  ProviderStatus,
} from './ai-provider.interface.js';
import { GeminiProvider } from './gemini.provider.js';
import { GroqProvider } from './groq.provider.js';
import { OpenRouterProvider } from './openrouter.provider.js';

@Injectable()
export class AiProviderOrchestrator {
  private readonly logger = new Logger(AiProviderOrchestrator.name);
  private readonly providers = new Map<AiProviderName, AiProvider>();
  private readonly primaryProviderName: AiProviderName;
  private readonly fallbackProviderNames: AiProviderName[];

  constructor(private readonly configService: ConfigService) {
    const geminiKey =
      this.configService.get<string>('GEMINI_API_KEY') ||
      this.configService.get<string>('AI_API_KEY');
    const groqKey = this.configService.get<string>('GROQ_API_KEY');
    const openrouterKey = this.configService.get<string>('OPENROUTER_API_KEY');

    const geminiModel =
      this.configService.get<string>('GEMINI_MODEL') || 'gemini-3.8-flash';
    const groqModel =
      this.configService.get<string>('GROQ_MODEL') || 'openai/gpt-oss-120b';
    const openrouterModel =
      this.configService.get<string>('OPENROUTER_MODEL') || 'meta-llama/llama-3.3-70b-instruct';

    this.providers.set('gemini', new GeminiProvider(geminiKey, geminiModel));
    this.providers.set('groq', new GroqProvider(groqKey, groqModel));
    this.providers.set('openrouter', new OpenRouterProvider(openrouterKey, openrouterModel));

    const configuredPrimary = (
      this.configService.get<string>('AI_PRIMARY_PROVIDER') || 'gemini'
    ).toLowerCase() as AiProviderName;
    this.primaryProviderName = ['gemini', 'groq', 'openrouter'].includes(configuredPrimary)
      ? configuredPrimary
      : 'gemini';

    const configuredFallbacks = (
      this.configService.get<string>('AI_FALLBACK_PROVIDERS') || 'groq,openrouter'
    )
      .toLowerCase()
      .split(',')
      .map((s) => s.trim() as AiProviderName)
      .filter((s) => ['gemini', 'groq', 'openrouter'].includes(s) && s !== this.primaryProviderName);

    this.fallbackProviderNames = configuredFallbacks;
    this.logStatus();
  }

  private logStatus() {
    const status = this.getProvidersStatus();
    const configuredNames = status.filter((s) => s.isConfigured).map((s) => s.name);
    if (configuredNames.length > 0) {
      this.logger.log(
        `AI Orchestrator initialized. Configured: [${configuredNames.join(', ')}]. Primary: '${
          this.primaryProviderName
        }'. Fallbacks: [${this.fallbackProviderNames.join(', ')}].`
      );
    } else {
      this.logger.log(
        'AI Orchestrator initialized in unconfigured standby mode (deterministic analytics remain fully active).'
      );
    }
  }

  getProvidersStatus(): ProviderStatus[] {
    return Array.from(this.providers.values()).map((p) => ({
      name: p.name,
      isConfigured: p.isConfigured(),
      model: p.getModelName(),
    }));
  }

  isAnyProviderConfigured(): boolean {
    return Array.from(this.providers.values()).some((p) => p.isConfigured());
  }

  getProvider(name: AiProviderName): AiProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Executes completion with fallback sequence across configured providers
   */
  async generateCompletion(
    prompt: string,
    options?: CompletionOptions
  ): Promise<CompletionResult> {
    const executionOrder: AiProviderName[] = [
      this.primaryProviderName,
      ...this.fallbackProviderNames,
    ];

    // Deduplicate while preserving order
    const uniqueOrder = Array.from(new Set(executionOrder));
    const configuredProviders = uniqueOrder
      .map((name) => this.providers.get(name))
      .filter((p): p is AiProvider => Boolean(p && p.isConfigured()));

    if (configuredProviders.length === 0) {
      throw new Error(
        'No AI provider is configured. Please configure GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY.'
      );
    }

    const errors: Array<{ provider: string; error: string }> = [];

    for (const provider of configuredProviders) {
      try {
        this.logger.debug(`Attempting completion via provider '${provider.name}'...`);
        const result = await provider.generateCompletion(prompt, options);
        return result;
      } catch (err: any) {
        const message = err.message || 'Unknown provider error';
        this.logger.warn(`Provider '${provider.name}' failed: ${message}. Checking fallback...`);
        errors.push({ provider: provider.name, error: message });
      }
    }

    const errorSummary = errors.map((e) => `${e.provider}: ${e.error}`).join('; ');
    throw new Error(`All configured AI providers failed. Details: ${errorSummary}`);
  }
}
