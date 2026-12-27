import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PublicUser, Role } from '../common/auth-protocol.js';
import { readJson, writeJson } from './json-file.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { hashRecoveryCode, matchStep } from './totp.js';

interface StoredUser extends Omit<PublicUser, 'twoFactor'> {
    passwordHash: string;
    passwordChanged: number;
    totpSecret?: string;
    totpLastStep?: number;
    recoveryCodes?: string[];
}

export class UserStore {

    protected users: StoredUser[] = [];
    protected readonly file: string;

    constructor(directory: string) {
        this.file = join(directory, 'users.json');
    }

    async load(): Promise<void> {
        this.users = (await readJson<{ users: StoredUser[] }>(this.file, { users: [] })).users;
    }

    isEmpty(): boolean {
        return this.users.length === 0;
    }

    list(): PublicUser[] {
        return this.users.map(user => this.toPublic(user));
    }

    get(id: string): PublicUser | undefined {
        const user = this.users.find(u => u.id === id);
        return user && this.toPublic(user);
    }

    async check(username: string, password: string): Promise<PublicUser | undefined> {
        const user = this.users.find(u => u.username === username.trim().toLowerCase());
        if (!user || !await verifyPassword(password, user.passwordHash)) {
            return undefined;
        }
        return this.toPublic(user);
    }

    async add(username: string, password: string, role: Role): Promise<PublicUser> {
        const name = username.trim().toLowerCase();
        if (this.users.some(u => u.username === name)) {
            throw new Error(`The username "${name}" is already taken.`);
        }
        const now = Date.now();
        const user: StoredUser = { id: randomUUID(), username: name, role, created: now, passwordHash: await hashPassword(password), passwordChanged: now };
        this.users.push(user);
        await this.save();
        return this.toPublic(user);
    }

    async setPassword(id: string, password: string): Promise<void> {
        const user = this.require(id);
        user.passwordHash = await hashPassword(password);
        user.passwordChanged = Date.now();
        await this.save();
    }

    async setRole(id: string, role: Role): Promise<void> {
        const user = this.require(id);
        if (user.role === 'admin' && role !== 'admin' && this.admins() === 1) {
            throw new Error('There must always be at least one admin.');
        }
        user.role = role;
        await this.save();
    }

    async remove(id: string): Promise<void> {
        const user = this.require(id);
        if (user.role === 'admin' && this.admins() === 1) {
            throw new Error('You cannot remove the last admin.');
        }
        this.users = this.users.filter(u => u !== user);
        await this.save();
    }

    protected admins(): number {
        return this.users.filter(u => u.role === 'admin').length;
    }

    protected require(id: string): StoredUser {
        const user = this.users.find(u => u.id === id);
        if (!user) {
            throw new Error('This account no longer exists.');
        }
        return user;
    }

    protected toPublic({ id, username, role, created, totpSecret }: StoredUser): PublicUser {
        return { id, username, role, created, twoFactor: !!totpSecret };
    }

    async enableTwoFactor(id: string, secret: string, step: number, recoveryCodes: string[]): Promise<void> {
        const user = this.require(id);
        user.totpSecret = secret;
        user.totpLastStep = step;
        user.recoveryCodes = recoveryCodes.map(hashRecoveryCode);
        await this.save();
    }

    async disableTwoFactor(id: string): Promise<void> {
        const user = this.require(id);
        delete user.totpSecret;
        delete user.totpLastStep;
        delete user.recoveryCodes;
        await this.save();
    }

    async verifySecondFactor(id: string, code: string): Promise<'code' | 'recovery' | undefined> {
        const user = this.require(id);
        if (!user.totpSecret) {
            return undefined;
        }
        const step = matchStep(user.totpSecret, code);
        if (step !== undefined) {
            if (user.totpLastStep !== undefined && step <= user.totpLastStep) {
                return undefined;
            }
            user.totpLastStep = step;
            await this.save();
            return 'code';
        }
        const hash = hashRecoveryCode(code);
        if (/[a-z]/i.test(code) && user.recoveryCodes?.includes(hash)) {
            user.recoveryCodes = user.recoveryCodes.filter(h => h !== hash);
            await this.save();
            return 'recovery';
        }
        return undefined;
    }

    async replaceRecoveryCodes(id: string, codes: string[]): Promise<void> {
        this.require(id).recoveryCodes = codes.map(hashRecoveryCode);
        await this.save();
    }

    recoveryCodesLeft(id: string): number {
        return this.require(id).recoveryCodes?.length ?? 0;
    }

    protected save(): Promise<void> {
        return writeJson(this.file, { users: this.users });
    }
}
