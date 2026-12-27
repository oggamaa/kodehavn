import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { MessagingListenerContribution } from '@theia/core/lib/node/messaging/messaging-listeners';
import { WsRequestValidatorContribution } from '@theia/core/lib/node/ws-request-validators';
import { ContainerModule } from '@theia/core/shared/inversify';
import { AuthContribution } from './auth-contribution.js';

export default new ContainerModule(bind => {
    bind(AuthContribution).toSelf().inSingletonScope();
    bind(BackendApplicationContribution).toService(AuthContribution);
    bind(WsRequestValidatorContribution).toService(AuthContribution);
    bind(MessagingListenerContribution).toService(AuthContribution);
});
