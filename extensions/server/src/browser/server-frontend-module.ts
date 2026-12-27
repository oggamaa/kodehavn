import '../../src/browser/style.css';

import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { CommandContribution } from '@theia/core/lib/common/command';
import { ContainerModule } from '@theia/core/shared/inversify';
import { AccountContribution } from './account-contribution.js';

export default new ContainerModule(bind => {
    bind(AccountContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(AccountContribution);
    bind(CommandContribution).toService(AccountContribution);
});
