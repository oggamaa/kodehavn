// SPDX-License-Identifier: Apache-2.0
import '../../src/browser/style/index.css';

import { ChatWelcomeMessageProvider } from '@theia/ai-chat-ui/lib/browser/chat-tree-view';
import { ChatSessionsWelcomeMessageProvider } from '@theia/ai-ide/lib/browser/chat-sessions-welcome-message-provider';
import { WidgetFactory } from '@theia/core/lib/browser';
import { ContainerModule } from '@theia/core/shared/inversify';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { KodehavnChatWelcome } from './kodehavn-chat-welcome.js';
import { KodehavnWelcomeWidget } from './kodehavn-welcome-widget.js';

export default new ContainerModule((bind, unbind) => {
    bind(KodehavnWelcomeWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(context => ({
        id: GettingStartedWidget.ID,
        createWidget: () => context.container.get(KodehavnWelcomeWidget)
    })).inSingletonScope();

    // Theia bindet hier zwei Anbieter. Nur der erste wird ersetzt, der zweite bleibt.
    unbind(ChatWelcomeMessageProvider);
    bind(ChatWelcomeMessageProvider).to(KodehavnChatWelcome).inSingletonScope();
    bind(ChatWelcomeMessageProvider).to(ChatSessionsWelcomeMessageProvider).inSingletonScope();
});
