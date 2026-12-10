export type AiProviderName = 'gemini' | 'groq' | 'openrouter';

export interface CompletionOptions {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface CompletionResult {
  text: string;
  provider: AiProviderName;
  model: string;
}

export interface ProviderStatus {
  name: AiProviderName;
  isConfigured: boolean;
  model: string;
}

export interface AiProvider {
  readonly name: AiProviderName;
  isConfigured(): boolean;
  getModelName(): string;
  generateCompletion(prompt: string, options?: CompletionOptions): Promise<CompletionResult>;
}
