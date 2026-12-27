import { EnvVariablesServer } from '@theia/core/lib/common/env-variables';
import { BackendApplicationContribution, EarlyExpressMiddleware } from '@theia/core/lib/node/backend-application';
import { FileUri } from '@theia/core/lib/common/file-uri';
import { MessagingListenerContribution } from '@theia/core/lib/node/messaging/messaging-listeners';
import { WsRequestValidatorContribution } from '@theia/core/lib/node/ws-request-validators';
import { inject, injectable } from '@theia/core/shared/inversify';
import type { IncomingMessage, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { Socket } from 'socket.io';
import { createAuthMiddleware } from './auth-routes.js';
import { AuthService } from './auth-service.js';

@injectable()
export class AuthContribution implements BackendApplicationContribution, WsRequestValidatorContribution, MessagingListenerContribution {

    @inject(EarlyExpressMiddleware) protected readonly early: EarlyExpressMiddleware;
    @inject(EnvVariablesServer) protected readonly env: EnvVariablesServer;

    protected auth: AuthService | undefined;
    protected ready: Promise<AuthService> | undefined;

    initialize(): void {
        this.ready = this.start();
        let middleware: ReturnType<typeof createAuthMiddleware> | undefined;
        this.early.handlers.unshift(async (req, res, next) => {
            try {
                middleware ??= createAuthMiddleware(await this.ready!);
                middleware(req, res, next);
            } catch {
                res.status(503).type('text').send('Kodehavn could not load its accounts. See the server log.');
            }
        });
    }

    async onStart(server: Server): Promise<void> {
        const auth = await this.ready!;
        const token = auth.pendingSetupToken;
        if (token) {
            const port = (server.address() as AddressInfo | null)?.port ?? 3000;
            const base = process.env.KODEHAVN_PUBLIC_URL?.replace(/\/+$/, '') ?? `http://localhost:${port}`;
            console.log([
                '',
                '  ┌──────────────────────────────────────────────────────────────',
                '  │ Kodehavn has no accounts yet. Open this link to create the admin:',
                `  │ ${base}/setup?token=${token}`,
                '  │ The link works once and only until this server restarts.',
                '  └──────────────────────────────────────────────────────────────',
                ''
            ].join('\n'));
        }
    }

    async allowWsUpgrade(request: IncomingMessage): Promise<boolean> {
        return !!(await this.ready!).identify(request);
    }

    async onDidWebSocketUpgrade(request: IncomingMessage, socket: Socket): Promise<void> {
        const auth = await this.ready!;
        const signedIn = auth.identify(request);
        if (signedIn) {
            auth.track(signedIn.sessionKey, socket);
        } else {
            socket.disconnect(true);
        }
    }

    protected async start(): Promise<AuthService> {
        const directory = process.env.KODEHAVN_DATA_DIR ?? join(FileUri.fsPath(await this.env.getConfigDirUri()), 'server');
        const auth = new AuthService(directory);
        await auth.load();
        return auth;
    }
}
