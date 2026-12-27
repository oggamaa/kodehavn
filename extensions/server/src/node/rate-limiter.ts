const WINDOW = 15 * 60 * 1000;

export class RateLimiter {

    protected readonly failures = new Map<string, number[]>();

    constructor(protected readonly limit: number) { }

    blockedFor(key: string): number {
        const recent = this.recent(key);
        return recent.length >= this.limit ? Math.max(0, recent[0] + WINDOW - Date.now()) : 0;
    }

    fail(key: string): void {
        this.failures.set(key, [...this.recent(key), Date.now()]);
        if (this.failures.size > 10_000) {
            for (const k of this.failures.keys()) {
                if (!this.recent(k).length) {
                    this.failures.delete(k);
                }
            }
        }
    }

    reset(key: string): void {
        this.failures.delete(key);
    }

    protected recent(key: string): number[] {
        const since = Date.now() - WINDOW;
        return (this.failures.get(key) ?? []).filter(time => time > since);
    }
}
