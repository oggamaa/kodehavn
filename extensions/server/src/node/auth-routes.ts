import express from '@theia/core/shared/express';
import { randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { AUTH_API, STORAGE_API, MAX_PASSWORD, MIN_PASSWORD, Role, SESSION_COOKIE, USERNAME_PATTERN } from '../common/auth-protocol.js';
import { renderPage } from './auth-pages.js';
import { AuthService, SignedIn } from './auth-service.js';
import { SessionStore } from './session-store.js';
import { matchStep, newRecoveryCodes, newSecret, otpauthUrl } from './totp.js';

type Request = express.Request & { kodehavn?: SignedIn };

class ApiError extends Error {
    constructor(readonly status: number, message: string) {
        super(message);
    }
}

const isHttps = (req: express.Request) => req.secure || req.headers['x-forwarded-proto'] === 'https';
const isLocal = (req: express.Request) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '');

export function createAuthMiddleware(auth: AuthService): express.Handler {
    const json = express.json({ limit: '2mb' });
    const storage = createStorageApi(auth);
    const api = createApi(auth);

    return (req: Request, res, next) => {
        const path = req.path;
        if (path === '/login' || path === '/setup') {
            if (req.method !== 'GET') {
                res.sendStatus(405);
                return;
            }
            const empty = !!auth.pendingSetupToken;
            if (path === '/login' && empty) {
                res.redirect(302, '/setup');
                return;
            }
            if (path === '/setup' && !empty) {
                res.redirect(302, '/login');
                return;
            }
            if (path === '/login' && auth.identify(req)) {
                res.redirect(302, '/');
                return;
            }
            const nonce = randomBytes(16).toString('base64');
            res.set({
                'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
                'X-Frame-Options': 'DENY',
                'X-Content-Type-Options': 'nosniff',
                'Referrer-Policy': 'no-referrer',
                'Cache-Control': 'no-store'
            });
            const token = typeof req.query.token === 'string' ? req.query.token : '';
            res.type('html').send(renderPage(path === '/setup' ? 'setup' : 'login', nonce, {
                insecure: !isHttps(req) && !isLocal(req),
                setupToken: path === '/setup' ? token : undefined
            }));
            return;
        }
        if (path === AUTH_API || path.startsWith(`${AUTH_API}/`)) {
            json(req, res, error => error ? res.status(400).json({ error: 'The request could not be read.' }) : api(req, res));
            return;
        }
        const signedIn = auth.identify(req);
        if (signedIn && path === STORAGE_API) {
            json(req, res, error => error ? res.status(400).json({ error: 'The request could not be read.' }) : storage(req, res, signedIn));
            return;
        }
        if (signedIn) {
            req.kodehavn = signedIn;
            next();
            return;
        }
        if (req.method === 'GET' && (req.headers.accept ?? '').includes('text/html')) {
            const target = auth.pendingSetupToken ? '/setup' : `/login${req.originalUrl === '/' ? '' : `?next=${encodeURIComponent(req.originalUrl)}`}`;
            res.redirect(302, target);
            return;
        }
        res.status(401).json({ error: 'Sign in first.' });
    };
}

function createApi(auth: AuthService): (req: Request, res: express.Response) => void {
    const startSession = async (req: express.Request, res: express.Response, userId: string) => {
        const token = await auth.sessions.create(userId);
        res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isHttps(req), path: '/', maxAge: SessionStore.maxAge });
    };

    const requireUser = (req: Request): SignedIn => {
        const signedIn = auth.identify(req);
        if (!signedIn) {
            throw new ApiError(401, 'Sign in first.');
        }
        return signedIn;
    };

    const requireAdmin = (req: Request): SignedIn => {
        const signedIn = requireUser(req);
        if (signedIn.user.role !== 'admin') {
            throw new ApiError(403, 'Only admins can do this.');
        }
        return signedIn;
    };

    const text = (value: unknown, label: string): string => {
        if (typeof value !== 'string' || !value) {
            throw new ApiError(400, `Enter ${label}.`);
        }
        return value;
    };

    const username = (value: unknown): string => {
        const name = text(value, 'a username').trim().toLowerCase();
        if (!USERNAME_PATTERN.test(name)) {
            throw new ApiError(400, 'Usernames have 2 to 32 characters: letters, numbers, dots, hyphens or underscores.');
        }
        return name;
    };

    const password = (value: unknown): string => {
        const secret = text(value, 'a password');
        if (secret.length < MIN_PASSWORD) {
            throw new ApiError(400, `Use at least ${MIN_PASSWORD} characters for the password.`);
        }
        if (secret.length > MAX_PASSWORD) {
            throw new ApiError(400, `Use at most ${MAX_PASSWORD} characters for the password.`);
        }
        return secret;
    };

    const role = (value: unknown): Role => {
        if (value !== 'admin' && value !== 'member') {
            throw new ApiError(400, 'Choose a role.');
        }
        return value;
    };

    const sameOrigin = (req: express.Request): boolean => {
        try {
            return !!req.headers.origin && new URL(req.headers.origin).host === req.headers.host;
        } catch {
            return false;
        }
    };

    const routes: Record<string, (req: Request, res: express.Response, id?: string) => Promise<unknown>> = {
        'POST /login': async (req, res) => {
            const address = req.socket.remoteAddress ?? 'unknown';
            const name = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase().slice(0, 64) : '';
            const accountKey = `${address}|${name}`;
            const wait = Math.max(auth.perAccount.blockedFor(accountKey), auth.perAddress.blockedFor(address));
            if (wait) {
                throw new ApiError(429, `Too many failed attempts. Try again in ${Math.ceil(wait / 60_000)} minutes.`);
            }
            const user = name && typeof req.body?.password === 'string' && req.body.password.length <= MAX_PASSWORD
                ? await auth.users.check(name, req.body.password)
                : undefined;
            if (!user) {
                auth.perAccount.fail(accountKey);
                auth.perAddress.fail(address);
                throw new ApiError(401, 'Wrong username or password.');
            }
            auth.perAccount.reset(accountKey);
            if (user.twoFactor) {
                return { needsCode: true, challenge: auth.createChallenge(user.id) };
            }
            await startSession(req, res, user.id);
            return { user };
        },
        'POST /login/code': async (req, res) => {
            const address = req.socket.remoteAddress ?? 'unknown';
            const token = req.body?.challenge;
            const entry = auth.challenge(token);
            if (!entry) {
                throw new ApiError(401, 'This sign-in has expired. Enter your username and password again.');
            }
            const key = `${address}|code|${entry.userId}`;
            const wait = Math.max(auth.perAccount.blockedFor(key), auth.perAddress.blockedFor(address));
            if (wait) {
                throw new ApiError(429, `Too many failed attempts. Try again in ${Math.ceil(wait / 60_000)} minutes.`);
            }
            const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 32) : '';
            const result = code ? await auth.users.verifySecondFactor(entry.userId, code) : undefined;
            if (!result) {
                auth.failChallenge(token);
                auth.perAccount.fail(key);
                auth.perAddress.fail(address);
                throw new ApiError(401, auth.challenge(token) ? 'This code is not correct. Check the time on your phone, then try the newest code.' : 'Too many wrong codes. Enter your username and password again.');
            }
            auth.endChallenge(token);
            auth.perAccount.reset(key);
            await startSession(req, res, entry.userId);
            return { user: auth.users.get(entry.userId), recoveryCodesLeft: result === 'recovery' ? auth.users.recoveryCodesLeft(entry.userId) : undefined };
        },
        'POST /2fa/start': async req => {
            const { user } = requireUser(req);
            if (user.twoFactor) {
                throw new ApiError(409, 'Two-factor sign-in is already on.');
            }
            const secret = newSecret();
            auth.setPendingSecret(user.id, secret);
            const url = otpauthUrl(secret, user.username, process.env.KODEHAVN_2FA_ISSUER ?? 'Kodehavn');
            const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b1f2c', light: '#ffffff' } });
            return { secret, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
        },
        'POST /2fa/enable': async req => {
            const { user } = requireUser(req);
            const secret = auth.pendingSecret(user.id);
            if (!secret) {
                throw new ApiError(400, 'The setup has expired. Start again.');
            }
            const step = matchStep(secret, text(req.body?.code, 'the code from your app'));
            if (step === undefined) {
                throw new ApiError(400, 'This code is not correct. Check the time on your phone, then try the newest code.');
            }
            const recoveryCodes = newRecoveryCodes();
            await auth.users.enableTwoFactor(user.id, secret, step, recoveryCodes);
            auth.clearPendingSecret(user.id);
            return { recoveryCodes };
        },
        'POST /2fa/disable': async req => {
            const { user } = requireUser(req);
            if (!await auth.users.check(user.username, text(req.body?.password, 'your password'))) {
                throw new ApiError(400, 'Your password is not correct.');
            }
            await auth.users.disableTwoFactor(user.id);
            return {};
        },
        'POST /2fa/recovery-codes': async req => {
            const { user } = requireUser(req);
            if (!user.twoFactor) {
                throw new ApiError(400, 'Two-factor sign-in is off.');
            }
            if (!await auth.users.check(user.username, text(req.body?.password, 'your password'))) {
                throw new ApiError(400, 'Your password is not correct.');
            }
            const recoveryCodes = newRecoveryCodes();
            await auth.users.replaceRecoveryCodes(user.id, recoveryCodes);
            return { recoveryCodes };
        },
        'POST /setup': async (req, res) => {
            if (!auth.pendingSetupToken) {
                throw new ApiError(409, 'Kodehavn is already set up. Sign in instead.');
            }
            if (!auth.checkSetupToken(req.body?.token)) {
                auth.perAddress.fail(req.socket.remoteAddress ?? 'unknown');
                throw new ApiError(403, 'This setup link is not valid. Open the link printed in the server log when Kodehavn started.');
            }
            const user = await auth.users.add(username(req.body.username), password(req.body.password), 'admin');
            auth.finishSetup();
            await startSession(req, res, user.id);
            return { user };
        },
        'POST /logout': async (req, res) => {
            const signedIn = auth.identify(req);
            if (signedIn) {
                await auth.endSession(signedIn.sessionKey);
            }
            res.clearCookie(SESSION_COOKIE, { path: '/' });
            return {};
        },
        'GET /me': async req => ({ user: requireUser(req).user }),
        'POST /password': async req => {
            const { user, sessionKey } = requireUser(req);
            const fresh = password(req.body?.newPassword);
            if (!await auth.users.check(user.username, text(req.body?.currentPassword, 'your current password'))) {
                throw new ApiError(400, 'Your current password is not correct.');
            }
            await auth.users.setPassword(user.id, fresh);
            await auth.endSessionsOf(user.id, sessionKey);
            return {};
        },
        'GET /users': async req => {
            requireAdmin(req);
            return { users: auth.users.list() };
        },
        'POST /users': async req => {
            requireAdmin(req);
            try {
                return { user: await auth.users.add(username(req.body?.username), password(req.body?.password), role(req.body?.role)) };
            } catch (error) {
                throw error instanceof ApiError ? error : new ApiError(400, (error as Error).message);
            }
        },
        'DELETE /users/:id': async (req, _res, id) => {
            const { user } = requireAdmin(req);
            if (id === user.id) {
                throw new ApiError(400, 'You cannot remove your own account.');
            }
            await auth.users.remove(id!).catch(error => { throw new ApiError(400, error.message); });
            await auth.storage.remove(id!);
            await auth.endSessionsOf(id!);
            return {};
        },
        'POST /users/:id/password': async (req, _res, id) => {
            requireAdmin(req);
            await auth.users.setPassword(id!, password(req.body?.password)).catch(error => { throw error instanceof ApiError ? error : new ApiError(400, error.message); });
            await auth.endSessionsOf(id!);
            return {};
        },
        'POST /users/:id/2fa': async (req, _res, id) => {
            requireAdmin(req);
            await auth.users.disableTwoFactor(id!).catch(error => { throw new ApiError(400, error.message); });
            await auth.endSessionsOf(id!);
            return {};
        },
        'POST /users/:id/role': async (req, _res, id) => {
            requireAdmin(req);
            await auth.users.setRole(id!, role(req.body?.role)).catch(error => { throw error instanceof ApiError ? error : new ApiError(400, error.message); });
            return {};
        }
    };

    return async (req, res) => {
        res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        const rest = req.path.slice(AUTH_API.length) || '/';
        const match = rest.match(/^\/users\/([0-9a-f-]{36})(\/(password|role|2fa))?$/);
        const route = match ? `${req.method} /users/:id${match[2] ?? ''}` : `${req.method} ${rest}`;
        const handler = routes[route];
        try {
            if (!handler) {
                throw new ApiError(404, 'Not found.');
            }
            if (req.method !== 'GET' && !sameOrigin(req)) {
                throw new ApiError(403, 'This request came from another site and was blocked.');
            }
            res.json(await handler(req, res, match?.[1]));
        } catch (error) {
            const status = error instanceof ApiError ? error.status : 500;
            if (status === 500) {
                console.error('Kodehavn sign-in:', error);
            }
            res.status(status).json({ error: status === 500 ? 'Something went wrong on the server.' : (error as Error).message });
        }
    };
}

function createStorageApi(auth: AuthService): (req: express.Request, res: express.Response, signedIn: SignedIn) => Promise<void> {
    return async (req, res, { user }) => {
        res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        try {
            if (req.method === 'GET') {
                res.json({ data: await auth.storage.all(user.id) });
                return;
            }
            if (req.method !== 'POST') {
                res.status(405).json({ error: 'Not allowed.' });
                return;
            }
            const origin = req.headers.origin;
            if (!origin || new URL(origin).host !== req.headers.host) {
                res.status(403).json({ error: 'This request came from another site and was blocked.' });
                return;
            }
            const entries = req.body?.entries;
            if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
                res.status(400).json({ error: 'Nothing to save.' });
                return;
            }
            await auth.storage.set(user.id, entries);
            res.json({});
        } catch (error) {
            res.status(400).json({ error: (error as Error).message });
        }
    };
}
