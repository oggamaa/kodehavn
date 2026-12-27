import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { readJson, writeJson } from './json-file.js';

const MAX_AGE = 14 * 24 * 60 * 60 * 1000;
const IDLE = 7 * 24 * 60 * 60 * 1000;

interface Session {
    userId: string;
    created: number;
    lastSeen: number;
}

export class SessionStore {

    protected sessions = new Map<string, Session>();
    protected readonly file: string;
    protected saveTimer: NodeJS.Timeout | undefined;

    constructor(directory: string) {
        this.file = join(directory, 'sessions.json');
    }

    static readonly maxAge = MAX_AGE;

    async load(): Promise<void> {
        const stored = await readJson<Record<string, Session>>(this.file, {});
        this.sessions = new Map(Object.entries(stored));
        this.prune();
    }

    async create(userId: string): Promise<string> {
        const token = randomBytes(32).toString('base64url');
        const now = Date.now();
        this.sessions.set(this.key(token), { userId, created: now, lastSeen: now });
        await this.save();
        return token;
    }

    find(token: string | undefined): { userId: string, key: string } | undefined {
        if (!token || token.length > 100) {
            return undefined;
        }
        const key = this.key(token);
        const session = this.sessions.get(key);
        if (!session || this.expired(session)) {
            return undefined;
        }
        if (Date.now() - session.lastSeen > 60_000) {
            session.lastSeen = Date.now();
            this.saveLater();
        }
        return { userId: session.userId, key };
    }

    async revoke(key: string): Promise<void> {
        this.sessions.delete(key);
        await this.save();
    }

    async revokeUser(userId: string, except?: string): Promise<string[]> {
        const removed = [...this.sessions].filter(([key, s]) => s.userId === userId && key !== except).map(([key]) => key);
        removed.forEach(key => this.sessions.delete(key));
        await this.save();
        return removed;
    }

    keyOf(token: string): string {
        return this.key(token);
    }

    protected key(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }

    protected expired(session: Session): boolean {
        const now = Date.now();
        return now - session.created > MAX_AGE || now - session.lastSeen > IDLE;
    }

    protected prune(): void {
        for (const [key, session] of this.sessions) {
            if (this.expired(session)) {
                this.sessions.delete(key);
            }
        }
    }

    protected saveLater(): void {
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.save().catch(() => undefined), 5000);
    }

    protected save(): Promise<void> {
        clearTimeout(this.saveTimer);
        this.prune();
        return writeJson(this.file, Object.fromEntries(this.sessions));
    }
}
