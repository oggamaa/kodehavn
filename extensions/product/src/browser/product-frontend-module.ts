import '../../src/browser/style/index.css';

import { ChatWelcomeMessageProvider } from '@theia/ai-chat-ui/lib/browser/chat-tree-view';
import { ChatSessionsWelcomeMessageProvider } from '@theia/ai-ide/lib/browser/chat-sessions-welcome-message-provider';
import { FrontendApplicationContribution, RemoteConnectionProvider, ServiceConnectionProvider, WidgetFactory } from '@theia/core/lib/browser';
import { CommandContribution } from '@theia/core/lib/common/command';
import { MenuContribution } from '@theia/core/lib/common/menu';
import { PreferenceContribution } from '@theia/core/lib/common/preferences';
import { ContainerModule } from '@theia/core/shared/inversify';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { AI_PROBE_PATH, AiProbe } from '../common/ai-probe-protocol.js';
import { ConnectAiContribution } from './ai/connect-ai-contribution.js';
import { KodehavnChatWelcome } from './kodehavn-chat-welcome.js';
import { KodehavnWelcomeWidget } from './kodehavn-welcome-widget.js';
import { OnboardingContribution } from './onboarding/onboarding-contribution.js';
import { onboardingPreferences } from './onboarding/onboarding-preferences.js';
import { KodehavnThemeContribution } from './theme/kodehavn-theme-contribution.js';
import { KodehavnWorkspaceContribution } from './workspaces/workspace-contribution.js';
import { WorkspaceStore } from './workspaces/workspace-store.js';

export default new ContainerModule((bind, unbind) => {
    bind(KodehavnWelcomeWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(context => ({
        id: GettingStartedWidget.ID,
        createWidget: () => context.container.get(KodehavnWelcomeWidget)
    })).inSingletonScope();

    bind(KodehavnThemeContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(KodehavnThemeContribution);

    bind(AiProbe).toDynamicValue(({ container }) =>
        container.get<ServiceConnectionProvider>(RemoteConnectionProvider).createProxy<AiProbe>(AI_PROBE_PATH)
    ).inSingletonScope();
    bind(ConnectAiContribution).toSelf().inSingletonScope();
    bind(CommandContribution).toService(ConnectAiContribution);

    bind(WorkspaceStore).toSelf().inSingletonScope();
    bind(PreferenceContribution).toConstantValue({ schema: onboardingPreferences });
    for (const contribution of [KodehavnWorkspaceContribution, OnboardingContribution]) {
        bind(contribution).toSelf().inSingletonScope();
        bind(CommandContribution).toService(contribution);
        bind(MenuContribution).toService(contribution);
        bind(FrontendApplicationContribution).toService(contribution);
    }

    unbind(ChatWelcomeMessageProvider);
    bind(ChatWelcomeMessageProvider).to(KodehavnChatWelcome).inSingletonScope();
    bind(ChatWelcomeMessageProvider).to(ChatSessionsWelcomeMessageProvider).inSingletonScope();
});
