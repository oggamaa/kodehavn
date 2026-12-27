import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP = 30;

export function newSecret(): string {
    const bytes = randomBytes(20);
    let bits = '';
    for (const byte of bytes) {
        bits += byte.toString(2).padStart(8, '0');
    }
    let out = '';
    for (let i = 0; i + 5 <= bits.length; i += 5) {
        out += ALPHABET[parseInt(bits.slice(i, i + 5), 2)];
    }
    return out;
}

function decode(secret: string): Buffer {
    let bits = '';
    for (const char of secret.replace(/=+$/, '').toUpperCase()) {
        const index = ALPHABET.indexOf(char);
        if (index >= 0) {
            bits += index.toString(2).padStart(5, '0');
        }
    }
    const bytes: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return Buffer.from(bytes);
}

function codeAt(key: Buffer, counter: number): string {
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(BigInt(counter));
    const digest = createHmac('sha1', key).update(message).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
    return value.toString().padStart(6, '0');
}

export function currentStep(now = Date.now()): number {
    return Math.floor(now / 1000 / STEP);
}

export function matchStep(secret: string, code: string, now = Date.now()): number | undefined {
    const clean = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) {
        return undefined;
    }
    const key = decode(secret);
    const step = currentStep(now);
    for (const candidate of [step - 1, step, step + 1]) {
        const expected = codeAt(key, candidate);
        if (timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) {
            return candidate;
        }
    }
    return undefined;
}

export function codeFor(secret: string, now = Date.now()): string {
    return codeAt(decode(secret), currentStep(now));
}

export function otpauthUrl(secret: string, account: string, issuer: string): string {
    const label = encodeURIComponent(`${issuer}:${account}`);
    return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP}`;
}

export function newRecoveryCodes(): string[] {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    return Array.from({ length: 10 }, () => {
        let code = '';
        for (let i = 0; i < 10; i++) {
            code += chars[randomInt(chars.length)];
        }
        return `${code.slice(0, 5)}-${code.slice(5)}`;
    });
}

export function hashRecoveryCode(code: string): string {
    return createHash('sha256').update(code.trim().toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
}
