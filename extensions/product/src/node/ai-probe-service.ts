import { injectable } from '@theia/core/shared/inversify';
import { AiProbe, AiProbeResult, AiProviderId, ProbedModel } from '../common/ai-probe-protocol.js';

const TIMEOUT = 15_000;
const NOT_CHAT = /audio|realtime|tts|transcribe|image|embedding|moderation|search|dall-e|whisper|davinci|babbage|codex|computer-use/i;

class ProbeError extends Error { }

@injectable()
export class AiProbeService implements AiProbe {

    async listModels(provider: AiProviderId, credential: string): Promise<AiProbeResult> {
        const value = credential.trim();
        if (!value) {
            return { models: [], error: provider === 'ollama' ? 'Enter the address of your Ollama server.' : 'Paste your API key first.' };
        }
        try {
            const models = await this.fetchModels(provider, value);
            if (!models.length) {
                return {
                    models, error: provider === 'ollama'
                        ? 'Ollama is running, but no model is installed. Run "ollama pull llama3.2" in a terminal, then try again.'
                        : 'The key works, but this account has no chat models.'
                };
            }
            return { models };
        } catch (error) {
            return { models: [], error: this.describe(provider, value, error) };
        }
    }

    protected async fetchModels(provider: AiProviderId, value: string): Promise<ProbedModel[]> {
        switch (provider) {
            case 'openai': {
                const body = await this.get('https://api.openai.com/v1/models', { authorization: `Bearer ${value}` });
                return (body.data as { id: string, created?: number }[])
                    .filter(m => /^(gpt-|o\d|chatgpt-)/.test(m.id) && !NOT_CHAT.test(m.id))
                    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
                    .map(m => ({ id: m.id, label: m.id }));
            }
            case 'anthropic': {
                const body = await this.get('https://api.anthropic.com/v1/models?limit=100', { 'x-api-key': value, 'anthropic-version': '2023-06-01' });
                return (body.data as { id: string, display_name?: string }[]).map(m => ({ id: m.id, label: m.display_name ?? m.id }));
            }
            case 'google': {
                const body = await this.get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': value });
                return (body.models as { name: string, displayName?: string, supportedGenerationMethods?: string[] }[])
                    .filter(m => m.supportedGenerationMethods?.includes('generateContent') && /gemini/i.test(m.name) && !NOT_CHAT.test(m.name))
                    .map(m => ({ id: m.name.replace(/^models\//, ''), label: m.displayName ?? m.name }));
            }
            case 'ollama': {
                const body = await this.get(`${this.ollamaHost(value)}/api/tags`, {});
                return (body.models as { name: string }[]).map(m => ({ id: m.name, label: m.name }));
            }
        }
    }

    protected ollamaHost(value: string): string {
        const withScheme = /^https?:\/\//i.test(value) ? value : `http://${value}`;
        const url = new URL(withScheme);
        return url.origin + url.pathname.replace(/\/+$/, '');
    }

    protected async get(url: string, headers: Record<string, string>): Promise<Record<string, unknown>> {
        let response: Response;
        try {
            response = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT) });
        } catch {
            throw new ProbeError('unreachable');
        }
        if (response.status === 401 || response.status === 403) {
            throw new ProbeError('rejected');
        }
        if (response.status === 429) {
            throw new ProbeError('limit');
        }
        if (!response.ok) {
            throw new ProbeError(`status ${response.status}`);
        }
        try {
            return await response.json() as Record<string, unknown>;
        } catch {
            throw new ProbeError('invalid');
        }
    }

    protected describe(provider: AiProviderId, value: string, error: unknown): string {
        const reason = error instanceof ProbeError ? error.message : '';
        if (provider === 'ollama') {
            if (error instanceof TypeError) {
                return 'This is not a valid address. It usually looks like http://localhost:11434.';
            }
            return reason === 'unreachable' || reason === 'invalid'
                ? `Could not reach Ollama at ${this.safeHost(value)}. Check that Ollama is running and the address is right.`
                : `Ollama answered with an error (${reason}).`;
        }
        switch (reason) {
            case 'rejected': return 'The key was not accepted. Check that you copied all of it and that it is still active.';
            case 'limit': return 'The provider is limiting requests or the account has no credit left. Check your billing, then try again.';
            case 'unreachable': return 'Could not reach the provider. Check your internet connection.';
            default: return `The provider answered with an error (${reason || 'unknown'}). Try again in a moment.`;
        }
    }

    protected safeHost(value: string): string {
        try {
            return this.ollamaHost(value);
        } catch {
            return value;
        }
    }
}
