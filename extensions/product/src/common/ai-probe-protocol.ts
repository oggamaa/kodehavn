export const AI_PROBE_PATH = '/services/kodehavn-ai-probe';

export type AiProviderId = 'openai' | 'anthropic' | 'google' | 'ollama';

export interface ProbedModel {
    id: string;
    label: string;
}

export interface AiProbeResult {
    models: ProbedModel[];
    error?: string;
}

export const AiProbe = Symbol('AiProbe');
export interface AiProbe {
    listModels(provider: AiProviderId, credential: string): Promise<AiProbeResult>;
}
