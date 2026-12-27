import { AUTH_API, PublicUser, Role } from '../common/auth-protocol.js';

export class AuthRequestError extends Error {
    constructor(readonly status: number, message: string) {
        super(message);
    }
}

async function call<T>(method: string, path: string, body?: object): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${AUTH_API}${path}`, {
            method, credentials: 'same-origin',
            headers: body ? { 'content-type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new AuthRequestError(0, 'Could not reach the server.');
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new AuthRequestError(response.status, result.error ?? 'Something went wrong.');
    }
    return result as T;
}

export const authClient = {
    me: () => call<{ user: PublicUser }>('GET', '/me').then(r => r.user),
    logout: () => call('POST', '/logout'),
    changePassword: (currentPassword: string, newPassword: string) => call('POST', '/password', { currentPassword, newPassword }),
    users: () => call<{ users: PublicUser[] }>('GET', '/users').then(r => r.users),
    addUser: (username: string, password: string, role: Role) => call<{ user: PublicUser }>('POST', '/users', { username, password, role }),
    removeUser: (id: string) => call('DELETE', `/users/${id}`),
    resetPassword: (id: string, password: string) => call('POST', `/users/${id}/password`, { password }),
    setRole: (id: string, role: Role) => call('POST', `/users/${id}/role`, { role }),
    resetTwoFactor: (id: string) => call('POST', `/users/${id}/2fa`),
    startTwoFactor: () => call<{ secret: string, qr: string }>('POST', '/2fa/start'),
    enableTwoFactor: (code: string) => call<{ recoveryCodes: string[] }>('POST', '/2fa/enable', { code }).then(r => r.recoveryCodes),
    disableTwoFactor: (password: string) => call('POST', '/2fa/disable', { password }),
    newRecoveryCodes: (password: string) => call<{ recoveryCodes: string[] }>('POST', '/2fa/recovery-codes', { password }).then(r => r.recoveryCodes)
};
