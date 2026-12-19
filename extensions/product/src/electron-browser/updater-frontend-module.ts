// SPDX-License-Identifier: Apache-2.0
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { CommandContribution } from '@theia/core/lib/common/command';
import { MenuContribution } from '@theia/core/lib/common/menu';
import { PreferenceContribution } from '@theia/core/lib/common/preferences';
import { ElectronIpcConnectionProvider } from '@theia/core/lib/electron-browser/messaging/electron-ipc-connection-source';
import { ContainerModule } from '@theia/core/shared/inversify';
import { Updater, UPDATER_PATH } from '../common/updater-protocol.js';
import { UpdaterClientImpl, UpdaterContribution, updaterPreferences } from './updater-contribution.js';

export default new ContainerModule(bind => {
    bind(UpdaterClientImpl).toSelf().inSingletonScope();
    bind(Updater).toDynamicValue(({ container }) =>
        ElectronIpcConnectionProvider.createProxy<Updater>(container, UPDATER_PATH, container.get(UpdaterClientImpl))
    ).inSingletonScope();
    bind(PreferenceContribution).toConstantValue({ schema: updaterPreferences });
    bind(UpdaterContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(UpdaterContribution);
    bind(CommandContribution).toService(UpdaterContribution);
    bind(MenuContribution).toService(UpdaterContribution);
});
