export const AUTH_API = '/kodehavn/auth';
export const STORAGE_API = '/kodehavn/storage';
export const SESSION_COOKIE = 'kodehavn_session';
export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 200;
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,31}$/;

export type Role = 'admin' | 'member';

export interface PublicUser {
    id: string;
    username: string;
    role: Role;
    created: number;
    twoFactor: boolean;
}
