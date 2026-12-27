import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WindowService } from '@theia/core/lib/browser/window/window-service';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { PreferenceScope, PreferenceService } from '@theia/core/lib/common/preferences';
import { inject, injectable } from '@theia/core/shared/inversify';
import { AiProbe } from '../../common/ai-probe-protocol.js';
import { ConnectAiChoice, ConnectAiDialog } from './connect-ai-dialog.js';
import { ALIASES, DEFAULT_AGENT, MODEL_ALIASES, OLLAMA_HOST, OLLAMA_MODELS } from './providers.js';

export const CONNECT_AI: Command = { id: 'kodehavn.ai.connect', category: 'Kodehavn', label: 'Connect an AI…' };

@injectable()
export class ConnectAiContribution implements CommandContribution {

    @inject(AiProbe) protected readonly probe: AiProbe;
    @inject(PreferenceService) protected readonly preferences: PreferenceService;
    @inject(CommandRegistry) protected readonly commands: CommandRegistry;
    @inject(MessageService) protected readonly messages: MessageService;
    @inject(WindowService) protected readonly windows: WindowService;
    @inject(ApplicationShell) protected readonly shell: ApplicationShell;

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(CONNECT_AI, { execute: () => this.run() });
    }

    protected async run(): Promise<void> {
        await this.preferences.ready;
        const choice = await new ConnectAiDialog({
            ollamaHost: this.preferences.get<string>(OLLAMA_HOST, { fallback: 'http://localhost:11434' }),
            probe: (provider, credential) => this.probe.listModels(provider.id, credential),
            openLink: url => this.windows.openNewWindow(url, { external: true }),
            openAdvanced: () => this.commands.executeCommand('ai-chat-ui.show-settings')
        }).open();
        if (choice) {
            try {
                await this.save(choice);
            } catch (error) {
                this.messages.error(`Could not save the AI settings: ${error instanceof Error ? error.message : error}`);
                return;
            }
            this.messages.info(`Connected to ${choice.provider.name}. The chat now uses ${choice.model}.`);
            await this.commands.executeCommand('aiChat:toggle').catch(() => undefined);
            const width = Math.min(440, Math.round(window.innerWidth * 0.32));
            if (this.shell.rightPanelHandler.container.node.clientWidth < width) {
                this.shell.resize(width, 'right');
            }
        }
    }

    protected async save({ provider, credential, model, models }: ConnectAiChoice): Promise<void> {
        const scope = PreferenceScope.User;
        if (provider.id === 'ollama') {
            const host = /^https?:\/\//i.test(credential) ? credential : `http://${credential}`;
            await this.preferences.set(OLLAMA_HOST, host.replace(/\/+$/, ''), scope);
            await this.preferences.set(OLLAMA_MODELS, models.map(m => m.id), scope);
        } else {
            await this.preferences.set(provider.keyPreference!, credential, scope);
        }
        const aliases = { ...this.preferences.get<Record<string, { selectedModel?: string }>>(MODEL_ALIASES, { fallback: {} }) };
        for (const alias of ALIASES) {
            aliases[alias] = { selectedModel: `${provider.id}/${model}` };
        }
        await this.preferences.set(MODEL_ALIASES, aliases, scope);
        if (!this.preferences.get<string>(DEFAULT_AGENT)) {
            await this.preferences.set(DEFAULT_AGENT, 'Coder', scope);
        }
    }
}
