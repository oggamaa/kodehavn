// SPDX-License-Identifier: Apache-2.0
import { nls } from '@theia/core/lib/common/nls';
import { injectable } from '@theia/core/shared/inversify';
import * as React from '@theia/core/shared/react';
import { IdeChatWelcomeMessageProvider } from '@theia/ai-ide/lib/browser/ide-chat-welcome-message-provider';

/**
 * Modelle erscheinen erst, wenn ein Anbieter eingerichtet ist. Theia meldet bis dahin,
 * es seien keine Anbieter installiert. Hier führt der Hinweis stattdessen zur Einrichtung.
 */
@injectable()
export class KodehavnChatWelcome extends IdeChatWelcomeMessageProvider {

    protected override renderModelConfigurationScreen(): React.ReactNode {
        if (this.modelConfig?.hasModels) {
            return super.renderModelConfigurationScreen();
        }
        return <div className='theia-WelcomeMessage kh-chat-setup' key='setup-state'>
            <h2>{nls.localize('kodehavn/noAi', 'Noch keine KI verbunden')}</h2>
            <p>{nls.localize('kodehavn/noAiDetail',
                'Hinterlege einen API-Key für Claude, ChatGPT oder Gemini, oder verbinde ein lokales Modell über Ollama.')}</p>
            <button type='button' className='theia-button main' onClick={() => this.commandRegistry.executeCommand('ai-chat-ui.show-settings')}>
                {nls.localize('kodehavn/providers', 'KI verbinden')}
            </button>
        </div>;
    }
}
