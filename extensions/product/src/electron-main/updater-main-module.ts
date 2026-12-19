// SPDX-License-Identifier: Apache-2.0
import { JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { ElectronMainApplicationContribution } from '@theia/core/lib/electron-main/electron-main-application';
import { ElectronConnectionHandler } from '@theia/core/lib/electron-main/messaging/electron-connection-handler';
import { ContainerModule } from '@theia/core/shared/inversify';
import { UPDATER_PATH, UpdaterClient } from '../common/updater-protocol.js';
import { UpdaterService } from './updater-service.js';

export default new ContainerModule(bind => {
    bind(UpdaterService).toSelf().inSingletonScope();
    bind(ElectronMainApplicationContribution).toService(UpdaterService);
    bind(ElectronConnectionHandler).toDynamicValue(({ container }) =>
        new JsonRpcConnectionHandler<UpdaterClient>(UPDATER_PATH, client => {
            const service = container.get(UpdaterService);
            service.setClient(client);
            client.onDidCloseConnection(() => service.removeClient(client));
            return service;
        })
    ).inSingletonScope();
});
