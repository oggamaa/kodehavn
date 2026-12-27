import { join } from 'node:path';
import { readJson, writeJson } from './json-file.js';

const LIMIT = 2 * 1024 * 1024;

export class UserStorage {

    protected readonly cache = new Map<string, Record<string, unknown>>();

    constructor(protected readonly directory: string) { }

    async all(userId: string): Promise<Record<string, unknown>> {
        let data = this.cache.get(userId);
        if (!data) {
            data = await readJson<Record<string, unknown>>(this.file(userId), {});
            this.cache.set(userId, data);
        }
        return data;
    }

    async set(userId: string, entries: Record<string, unknown>): Promise<void> {
        const data = { ...await this.all(userId) };
        for (const [key, value] of Object.entries(entries)) {
            if (value === null || value === undefined) {
                delete data[key];
            } else {
                data[key] = value;
            }
        }
        if (Buffer.byteLength(JSON.stringify(data)) > LIMIT) {
            throw new Error('The saved layout is too large.');
        }
        this.cache.set(userId, data);
        await writeJson(this.file(userId), data);
    }

    async remove(userId: string): Promise<void> {
        this.cache.delete(userId);
        await writeJson(this.file(userId), {});
    }

    protected file(userId: string): string {
        return join(this.directory, 'storage', `${userId.replace(/[^0-9a-f-]/g, '')}.json`);
    }
}
