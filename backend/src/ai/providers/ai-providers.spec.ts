import { describe, it, expect, vi } from 'vitest';
import { GeminiProvider } from './gemini.provider.js';
import { GroqProvider } from './groq.provider.js';
import { OpenRouterProvider } from './openrouter.provider.js';
import { AiProviderOrchestrator } from './ai-provider-orchestrator.js';

describe('AI Providers Abstraction & Fallback Suite', () => {
  it('should report unconfigured when API key is missing or placeholder', () => {
    const gemini = new GeminiProvider('');
    expect(gemini.isConfigured()).toBe(false);

    const groq = new GroqProvider('your-groq-key');
    expect(groq.isConfigured()).toBe(false);

    const openrouter = new OpenRouterProvider(undefined);
    expect(openrouter.isConfigured()).toBe(false);
  });

  it('should report configured when valid API key is supplied', () => {
    const gemini = new GeminiProvider('AIzaSyD-valid-key');
    expect(gemini.isConfigured()).toBe(true);

    const groq = new GroqProvider('gsk_valid_key');
    expect(groq.isConfigured()).toBe(true);

    const openrouter = new OpenRouterProvider('sk-or-v1-valid');
    expect(openrouter.isConfigured()).toBe(true);
  });

  it('should redact secret API keys if an error occurs', async () => {
    const fakeKey = 'SUPER_SECRET_KEY_12345';
    const gemini = new GeminiProvider(fakeKey);

    // Mock global fetch to return 401 with body containing the key
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => `Invalid key: ${fakeKey}`,
    } as any);

    try {
      await expect(gemini.generateCompletion('Test prompt')).rejects.toThrow();
      try {
        await gemini.generateCompletion('Test prompt');
      } catch (err: any) {
        expect(err.message).not.toContain(fakeKey);
        expect(err.message).toContain('[REDACTED]');
      }
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('should seamlessly fallback to secondary provider when primary fails', async () => {
    const mockConfigService = {
      get: (key: string) => {
        if (key === 'GEMINI_API_KEY') return 'valid-gemini-key';
        if (key === 'GROQ_API_KEY') return 'valid-groq-key';
        if (key === 'AI_PRIMARY_PROVIDER') return 'gemini';
        if (key === 'AI_FALLBACK_PROVIDERS') return 'groq';
        return undefined;
      },
    } as any;

    const orchestrator = new AiProviderOrchestrator(mockConfigService);

    // Spy on providers: make gemini fail, groq succeed
    const geminiProvider = orchestrator.getProvider('gemini')!;
    const groqProvider = orchestrator.getProvider('groq')!;

    vi.spyOn(geminiProvider, 'generateCompletion').mockRejectedValue(
      new Error('Gemini 503 Overloaded')
    );
    vi.spyOn(groqProvider, 'generateCompletion').mockResolvedValue({
      text: 'Insight from Groq fallback',
      provider: 'groq',
      model: 'llama-3.3-70b-versatile',
    });

    const result = await orchestrator.generateCompletion('Summarize match');
    expect(result.provider).toBe('groq');
    expect(result.text).toBe('Insight from Groq fallback');
  });

  it('should gracefully throw user-friendly error when no provider is configured', async () => {
    const emptyConfigService = {
      get: () => undefined,
    } as any;

    const orchestrator = new AiProviderOrchestrator(emptyConfigService);
    expect(orchestrator.isAnyProviderConfigured()).toBe(false);

    await expect(orchestrator.generateCompletion('Test')).rejects.toThrow(
      'No AI provider is configured'
    );
  });
});
