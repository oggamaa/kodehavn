import { codicon, ConfirmDialog, SingleTextInputDialog } from '@theia/core/lib/browser';
import { ReactDialog } from '@theia/core/lib/browser/dialogs/react-dialog';
import * as React from '@theia/core/shared/react';
import { MIN_PASSWORD, PublicUser, Role, USERNAME_PATTERN } from '../common/auth-protocol.js';
import { authClient } from './auth-client.js';

export class ManageUsersDialog extends ReactDialog<void> {

    protected users: PublicUser[] = [];
    protected name = '';
    protected password = '';
    protected role: Role = 'member';
    protected error = '';
    protected notice = '';
    protected busy = false;

    constructor(protected readonly me: PublicUser) {
        super({ title: 'Users' });
        this.addClass('kh-account-dialog');
        this.addClass('kh-users-dialog');
        this.appendAcceptButton('Done');
        this.load();
    }

    get value(): void {
        return undefined;
    }

    protected async load(): Promise<void> {
        try {
            this.users = await authClient.users();
        } catch (error) {
            this.error = (error as Error).message;
        }
        this.update();
    }

    protected override handleEnter(event: KeyboardEvent): boolean | void {
        if (event.target instanceof HTMLInputElement) {
            this.add();
            return false;
        }
        if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLSelectElement) {
            return false;
        }
        return super.handleEnter(event);
    }

    protected render(): React.ReactNode {
        return <div className='kh-form'>
            <p className='kh-users-note'><i className={codicon('info')} aria-hidden='true' /> Every account can use the terminal and all files on this server. Only add people you trust. Admins can also manage users.</p>
            <ul className='kh-users'>
                {this.users.map(user => <li key={user.id}>
                    <i className={codicon(user.role === 'admin' ? 'shield' : 'account')} aria-hidden='true' />
                    <span className='kh-user-name'>{user.username}{user.id === this.me.id ? ' (you)' : ''}</span>
                    {user.twoFactor && <span className='kh-badge' title='Two-factor sign-in is on'>2FA</span>}
                    <select className='theia-select' aria-label={`Role of ${user.username}`} value={user.role} disabled={user.id === this.me.id}
                        onChange={e => this.run(() => authClient.setRole(user.id, e.target.value as Role), `${user.username} is now ${e.target.value === 'admin' ? 'an admin' : 'a member'}.`)}>
                        <option value='member'>Member</option>
                        <option value='admin'>Admin</option>
                    </select>
                    <button type='button' className='kh-icon-button' title='Turn off two-factor sign-in' aria-label={`Turn off two-factor sign-in for ${user.username}`}
                        disabled={user.id === this.me.id || !user.twoFactor} onClick={() => this.resetTwoFactor(user)}>
                        <i className={codicon('unlock')} aria-hidden='true' />
                    </button>
                    <button type='button' className='kh-icon-button' title='Set new password' aria-label={`Set a new password for ${user.username}`}
                        disabled={user.id === this.me.id} onClick={() => this.reset(user)}>
                        <i className={codicon('key')} aria-hidden='true' />
                    </button>
                    <button type='button' className='kh-icon-button' title='Remove' aria-label={`Remove ${user.username}`}
                        disabled={user.id === this.me.id} onClick={() => this.remove(user)}>
                        <i className={codicon('trash')} aria-hidden='true' />
                    </button>
                </li>)}
            </ul>
            <span className='kh-form-label'>Add a user</span>
            <div className='kh-add-user'>
                <input className='theia-input' aria-label='Username' placeholder='Username' autoComplete='off' spellCheck={false} maxLength={32}
                    value={this.name} onChange={e => { this.name = e.target.value; this.update(); }} />
                <input className='theia-input' aria-label='Password' placeholder={`Password, ${MIN_PASSWORD}+ characters`} type='password' autoComplete='new-password' maxLength={200}
                    value={this.password} onChange={e => { this.password = e.target.value; this.update(); }} />
                <select className='theia-select' aria-label='Role' value={this.role} onChange={e => { this.role = e.target.value as Role; this.update(); }}>
                    <option value='member'>Member</option>
                    <option value='admin'>Admin</option>
                </select>
                <button type='button' className='theia-button' disabled={this.busy || !this.name || !this.password} onClick={() => this.add()}>Add</button>
            </div>
            {this.error && <p className='kh-error' role='alert'>{this.error}</p>}
            {this.notice && <p className='kh-success' role='status'>{this.notice}</p>}
        </div>;
    }

    protected async add(): Promise<void> {
        const name = this.name.trim().toLowerCase();
        if (!USERNAME_PATTERN.test(name)) {
            this.showError('Usernames have 2 to 32 characters: letters, numbers, dots, hyphens or underscores.');
            return;
        }
        if (this.password.length < MIN_PASSWORD) {
            this.showError(`Use at least ${MIN_PASSWORD} characters for the password.`);
            return;
        }
        const ok = await this.run(() => authClient.addUser(name, this.password, this.role), `${name} can now sign in.`);
        if (ok) {
            this.name = '';
            this.password = '';
            this.update();
        }
    }

    protected async reset(user: PublicUser): Promise<void> {
        const password = await new SingleTextInputDialog({
            title: `New Password for ${user.username}`,
            confirmButtonLabel: 'Set Password',
            validate: value => value.length >= MIN_PASSWORD ? '' : `Use at least ${MIN_PASSWORD} characters.`
        }).open();
        if (password) {
            await this.run(() => authClient.resetPassword(user.id, password), `New password set. ${user.username} was signed out everywhere.`);
        }
    }

    protected async resetTwoFactor(user: PublicUser): Promise<void> {
        const confirmed = await new ConfirmDialog({
            title: `Turn off two-factor sign-in for ${user.username}?`,
            msg: `Use this when ${user.username} lost their phone and recovery codes. They are signed out and can sign in with their password only, then turn it on again.`,
            ok: 'Turn Off'
        }).open();
        if (confirmed) {
            await this.run(() => authClient.resetTwoFactor(user.id), `Two-factor sign-in is off for ${user.username}.`);
        }
    }

    protected async remove(user: PublicUser): Promise<void> {
        const confirmed = await new ConfirmDialog({
            title: `Remove ${user.username}?`,
            msg: `${user.username} is signed out right away and can no longer sign in. Files on the server stay where they are.`,
            ok: 'Remove'
        }).open();
        if (confirmed) {
            await this.run(() => authClient.removeUser(user.id), `${user.username} was removed.`);
        }
    }

    protected async run(action: () => Promise<unknown>, success: string): Promise<boolean> {
        this.busy = true;
        this.error = '';
        this.notice = '';
        this.update();
        try {
            await action();
            this.notice = success;
            return true;
        } catch (error) {
            this.error = (error as Error).message;
            return false;
        } finally {
            this.busy = false;
            await this.load();
        }
    }

    protected showError(message: string): void {
        this.error = message;
        this.notice = '';
        this.update();
    }
}
