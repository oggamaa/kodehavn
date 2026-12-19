// SPDX-License-Identifier: Apache-2.0
import { injectable } from '@theia/core/shared/inversify';
import * as React from '@theia/core/shared/react';
import { IdeChatWelcomeMessageProvider } from '@theia/ai-ide/lib/browser/ide-chat-welcome-message-provider';

/**
 * Models only appear once a provider is set up. Until then Theia claims that no provider is
 * installed. This message leads to the setup instead.
 */
@injectable()
export class KodehavnChatWelcome extends IdeChatWelcomeMessageProvider {

    protected override renderModelConfigurationScreen(): React.ReactNode {
        if (this.modelConfig?.hasModels) {
            return super.renderModelConfigurationScreen();
        }
        return <div className='theia-WelcomeMessage kh-chat-setup' key='setup-state'>
            <h2>No AI connected yet</h2>
            <p>Add an API key for Claude, OpenAI or Gemini, or connect a local model through Ollama.</p>
            <button type='button' className='theia-button main' onClick={() => this.commandRegistry.executeCommand('ai-chat-ui.show-settings')}>
                Connect an AI
            </button>
        </div>;
    }
}
