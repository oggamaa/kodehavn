import '../../src/browser/style.css';

import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { CommandContribution } from '@theia/core/lib/common/command';
import { ContainerModule } from '@theia/core/shared/inversify';
import { AccountContribution } from './account-contribution.js';
import { ServerStorageService } from './server-storage-service.js';

export default new ContainerModule((bind, _unbind, _isBound, rebind) => {
    bind(ServerStorageService).toSelf().inSingletonScope();
    rebind(StorageService).toService(ServerStorageService);

    bind(AccountContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(AccountContribution);
    bind(CommandContribution).toService(AccountContribution);
});
