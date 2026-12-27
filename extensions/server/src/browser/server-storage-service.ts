import { StorageService } from '@theia/core/lib/browser/storage-service';
import { injectable } from '@theia/core/shared/inversify';
import { STORAGE_API } from '../common/auth-protocol.js';

const KEEPALIVE_LIMIT = 60 * 1024;

@injectable()
export class ServerStorageService implements StorageService {

    protected data: Promise<Record<string, unknown>> | undefined;
    protected pending: Record<string, unknown> = {};
    protected timer: number | undefined;

    constructor() {
        window.addEventListener('pagehide', () => this.flush(true));
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                this.flush(true);
            }
        });
    }

    async setData<T>(key: string, value?: T): Promise<void> {
        const data = await this.load();
        if (value === undefined) {
            delete data[key];
        } else {
            data[key] = JSON.parse(JSON.stringify(value));
        }
        this.pending[key] = value === undefined ? null : data[key];
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => this.flush(false), 1000);
    }

    async getData<T>(key: string, defaultValue?: T): Promise<T | undefined> {
        const data = await this.load();
        return key in data ? data[key] as T : defaultValue;
    }

    protected load(): Promise<Record<string, unknown>> {
        this.data ??= fetch(STORAGE_API, { credentials: 'same-origin' })
            .then(response => response.ok ? response.json() : { data: {} })
            .then(result => result.data ?? {})
            .catch(() => ({}));
        return this.data;
    }

    protected flush(leaving: boolean): void {
        window.clearTimeout(this.timer);
        const entries = this.pending;
        if (!Object.keys(entries).length) {
            return;
        }
        this.pending = {};
        const body = JSON.stringify({ entries });
        fetch(STORAGE_API, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body,
            keepalive: leaving && body.length < KEEPALIVE_LIMIT
        }).then(response => {
            if (!response.ok) {
                console.warn('Kodehavn could not save the layout on the server.');
            }
        }).catch(() => {
            this.pending = { ...entries, ...this.pending };
        });
    }
}
