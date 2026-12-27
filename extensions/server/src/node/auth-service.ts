import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'socket.io';
import { PublicUser, SESSION_COOKIE } from '../common/auth-protocol.js';
import { RateLimiter } from './rate-limiter.js';
import { SessionStore } from './session-store.js';
import { UserStore } from './user-store.js';

export interface SignedIn {
    user: PublicUser;
    sessionKey: string;
}

export class AuthService {

    readonly users: UserStore;
    readonly sessions: SessionStore;
    readonly perAccount = new RateLimiter(5);
    readonly perAddress = new RateLimiter(20);
    protected setupToken: string | undefined;
    protected readonly sockets = new Map<string, Set<Socket>>();

    constructor(directory: string) {
        this.users = new UserStore(directory);
        this.sessions = new SessionStore(directory);
    }

    async load(): Promise<void> {
        await Promise.all([this.users.load(), this.sessions.load()]);
        if (this.users.isEmpty()) {
            this.setupToken = randomBytes(24).toString('base64url');
        }
    }

    get pendingSetupToken(): string | undefined {
        return this.users.isEmpty() ? this.setupToken : undefined;
    }

    checkSetupToken(token: unknown): boolean {
        if (!this.pendingSetupToken || typeof token !== 'string') {
            return false;
        }
        const a = Buffer.from(token);
        const b = Buffer.from(this.pendingSetupToken);
        return a.length === b.length && timingSafeEqual(a, b);
    }

    finishSetup(): void {
        this.setupToken = undefined;
    }

    identify(request: IncomingMessage): SignedIn | undefined {
        const session = this.sessions.find(readCookie(request, SESSION_COOKIE));
        const user = session && this.users.get(session.userId);
        return user && session ? { user, sessionKey: session.key } : undefined;
    }

    track(sessionKey: string, socket: Socket): void {
        const set = this.sockets.get(sessionKey) ?? new Set<Socket>();
        set.add(socket);
        this.sockets.set(sessionKey, set);
        socket.once('disconnect', () => {
            set.delete(socket);
            if (!set.size) {
                this.sockets.delete(sessionKey);
            }
        });
    }

    disconnect(sessionKeys: string[]): void {
        for (const key of sessionKeys) {
            for (const socket of this.sockets.get(key) ?? []) {
                socket.disconnect(true);
            }
        }
    }

    async endSession(sessionKey: string): Promise<void> {
        await this.sessions.revoke(sessionKey);
        this.disconnect([sessionKey]);
    }

    async endSessionsOf(userId: string, except?: string): Promise<void> {
        this.disconnect(await this.sessions.revokeUser(userId, except));
    }
}

export function readCookie(request: IncomingMessage, name: string): string | undefined {
    for (const part of (request.headers.cookie ?? '').split(';')) {
        const index = part.indexOf('=');
        if (index > 0 && part.slice(0, index).trim() === name) {
            try {
                return decodeURIComponent(part.slice(index + 1).trim());
            } catch {
                return undefined;
            }
        }
    }
    return undefined;
}
