import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number, options: object) => Promise<Buffer>;
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const LENGTH = 32;

export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(password.normalize('NFKC'), salt, LENGTH, PARAMS);
    return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [kind, n, r, p, salt, key] = stored.split('$');
    if (kind !== 'scrypt' || !salt || !key) {
        return false;
    }
    const expected = Buffer.from(key, 'base64');
    const actual = await derive(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length,
        { N: Number(n), r: Number(r), p: Number(p), maxmem: PARAMS.maxmem });
    return timingSafeEqual(actual, expected);
}

let dummy: Promise<string> | undefined;

export async function burnTime(password: string): Promise<void> {
    dummy ??= hashPassword(randomBytes(16).toString('hex'));
    await verifyPassword(password, await dummy);
}
