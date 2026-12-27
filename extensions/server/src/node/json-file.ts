import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function readJson<T>(file: string, fallback: T): Promise<T> {
    try {
        return JSON.parse(await readFile(file, 'utf8')) as T;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return fallback;
        }
        throw error;
    }
}

let queue = Promise.resolve();

export function writeJson(file: string, data: unknown): Promise<void> {
    const run = queue.then(async () => {
        await mkdir(dirname(file), { recursive: true, mode: 0o700 });
        const temporary = `${file}.${process.pid}.tmp`;
        await writeFile(temporary, JSON.stringify(data, undefined, 2), { mode: 0o600 });
        await rename(temporary, file);
        await chmod(file, 0o600).catch(() => undefined);
    });
    queue = run.catch(() => undefined);
    return run;
}
