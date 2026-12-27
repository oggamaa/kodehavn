import { AiProviderId } from '../../common/ai-probe-protocol.js';

export interface ProviderInfo {
    id: AiProviderId;
    name: string;
    detail: string;
    icon: string;
    keyPreference?: string;
    keyUrl?: string;
    keyHint?: string;
    prefer: RegExp[];
}

export const OLLAMA_HOST = 'ai-features.ollama.ollamaHost';
export const OLLAMA_MODELS = 'ai-features.ollama.ollamaModels';
export const DEFAULT_AGENT = 'ai-features.chat.defaultChatAgent';
export const MODEL_ALIASES = 'ai-features.languageModelAliases';
export const ALIASES = ['default/universal', 'default/code', 'default/code-completion', 'default/summarize', 'default/fast'];

export const providers: ProviderInfo[] = [
    {
        id: 'openai', name: 'OpenAI', detail: 'ChatGPT models, with an API key', icon: 'sparkle',
        keyPreference: 'ai-features.openAiOfficial.openAiApiKey', keyUrl: 'https://platform.openai.com/api-keys', keyHint: 'sk-…',
        prefer: [/^gpt-\d+(\.\d+)?$/, /^gpt-\d/]
    },
    {
        id: 'anthropic', name: 'Claude', detail: 'Anthropic models, with an API key', icon: 'hubot',
        keyPreference: 'ai-features.anthropic.AnthropicApiKey', keyUrl: 'https://console.anthropic.com/settings/keys', keyHint: 'sk-ant-…',
        prefer: [/sonnet/, /opus/]
    },
    {
        id: 'google', name: 'Gemini', detail: 'Google models, with an API key', icon: 'star-empty',
        keyPreference: 'ai-features.google.apiKey', keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'AIza…',
        prefer: [/pro(?!.*preview)/, /flash(?!.*(lite|preview))/]
    },
    {
        id: 'ollama', name: 'Ollama', detail: 'Models on your own computer or server, free', icon: 'server',
        prefer: [/coder/, /qwen|llama|mistral|gemma/]
    }
];

export function recommendedModel(provider: ProviderInfo, ids: string[]): string | undefined {
    for (const pattern of provider.prefer) {
        const match = ids.find(id => pattern.test(id));
        if (match) {
            return match;
        }
    }
    return ids[0];
}
