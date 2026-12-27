import { ConnectionHandler, RpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { ContainerModule } from '@theia/core/shared/inversify';
import { AI_PROBE_PATH, AiProbe } from '../common/ai-probe-protocol.js';
import { AiProbeService } from './ai-probe-service.js';

export default new ContainerModule(bind => {
    bind(AiProbeService).toSelf().inSingletonScope();
    bind(AiProbe).toService(AiProbeService);
    bind(ConnectionHandler).toDynamicValue(({ container }) =>
        new RpcConnectionHandler(AI_PROBE_PATH, () => container.get<AiProbe>(AiProbe))
    ).inSingletonScope();
});
