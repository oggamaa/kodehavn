import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'socket.io';
import { PublicUser, SESSION_COOKIE } from '../common/auth-protocol.js';
import { RateLimiter } from './rate-limiter.js';
import { SessionStore } from './session-store.js';
import { UserStorage } from './user-storage.js';
import { UserStore } from './user-store.js';

export interface SignedIn {
    user: PublicUser;
    sessionKey: string;
}

export class AuthService {

    readonly users: UserStore;
    readonly sessions: SessionStore;
    readonly storage: UserStorage;
    readonly perAccount = new RateLimiter(5);
    readonly perAddress = new RateLimiter(20);
    protected setupToken: string | undefined;
    protected readonly sockets = new Map<string, Set<Socket>>();
    protected readonly challenges = new Map<string, { userId: string, expires: number, attempts: number }>();
    protected readonly pendingSecrets = new Map<string, { secret: string, expires: number }>();

    constructor(directory: string) {
        this.users = new UserStore(directory);
        this.sessions = new SessionStore(directory);
        this.storage = new UserStorage(directory);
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

    createChallenge(userId: string): string {
        const now = Date.now();
        for (const [key, value] of this.challenges) {
            if (value.expires < now) {
                this.challenges.delete(key);
            }
        }
        const token = randomBytes(32).toString('base64url');
        this.challenges.set(token, { userId, expires: now + 5 * 60_000, attempts: 0 });
        return token;
    }

    challenge(token: unknown): { userId: string, attempts: number } | undefined {
        const entry = typeof token === 'string' ? this.challenges.get(token) : undefined;
        if (!entry || entry.expires < Date.now()) {
            return undefined;
        }
        return entry;
    }

    failChallenge(token: string): void {
        const entry = this.challenges.get(token);
        if (entry && ++entry.attempts >= 5) {
            this.challenges.delete(token);
        }
    }

    endChallenge(token: string): void {
        this.challenges.delete(token);
    }

    setPendingSecret(userId: string, secret: string): void {
        this.pendingSecrets.set(userId, { secret, expires: Date.now() + 10 * 60_000 });
    }

    pendingSecret(userId: string): string | undefined {
        const entry = this.pendingSecrets.get(userId);
        return entry && entry.expires > Date.now() ? entry.secret : undefined;
    }

    clearPendingSecret(userId: string): void {
        this.pendingSecrets.delete(userId);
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
