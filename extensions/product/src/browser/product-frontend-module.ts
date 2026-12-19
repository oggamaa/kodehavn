// SPDX-License-Identifier: Apache-2.0
import '../../src/browser/style/index.css';

import { WidgetFactory } from '@theia/core/lib/browser';
import { ContainerModule } from '@theia/core/shared/inversify';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { KodehavnWelcomeWidget } from './kodehavn-welcome-widget.js';

export default new ContainerModule(bind => {
    bind(KodehavnWelcomeWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(context => ({
        id: GettingStartedWidget.ID,
        createWidget: () => context.container.get(KodehavnWelcomeWidget)
    })).inSingletonScope();
});
