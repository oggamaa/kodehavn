import { DialogError } from '@theia/core/lib/browser';
import { ReactDialog } from '@theia/core/lib/browser/dialogs/react-dialog';
import { Message } from '@theia/core/lib/browser/widgets';
import * as React from '@theia/core/shared/react';
import { MIN_PASSWORD } from '../common/auth-protocol.js';
import { authClient } from './auth-client.js';

export class ChangePasswordDialog extends ReactDialog<boolean> {

    protected current = '';
    protected fresh = '';
    protected repeat = '';
    protected error = '';
    protected busy = false;
    protected done = false;

    constructor() {
        super({ title: 'Change Password' });
        this.addClass('kh-account-dialog');
        this.appendCloseButton('Cancel');
        this.appendAcceptButton('Change Password');
        this.update();
    }

    get value(): boolean {
        return this.done;
    }

    protected override onActivateRequest(_message: Message): void {
        window.setTimeout(() => this.node.querySelector<HTMLInputElement>('#kh-current')?.focus(), 50);
    }

    protected override async isValid(): Promise<DialogError> {
        if (!this.current || !this.fresh || !this.repeat) {
            return { message: '', result: false };
        }
        if (this.fresh.length < MIN_PASSWORD) {
            return `Use at least ${MIN_PASSWORD} characters for the new password.`;
        }
        return this.fresh === this.repeat ? '' : 'The new passwords do not match.';
    }

    protected override async accept(): Promise<void> {
        if (this.busy || await this.isValid() !== '') {
            return;
        }
        this.busy = true;
        this.error = '';
        this.update();
        try {
            await authClient.changePassword(this.current, this.fresh);
            this.done = true;
            super.accept();
        } catch (error) {
            this.error = (error as Error).message;
        } finally {
            this.busy = false;
            this.update();
        }
    }

    protected render(): React.ReactNode {
        const field = (id: string, label: string, value: string, set: (v: string) => void, autoComplete: string) => <>
            <label htmlFor={id}>{label}</label>
            <input id={id} className='theia-input' type='password' autoComplete={autoComplete} maxLength={200} value={value}
                onChange={e => { set(e.target.value); this.error = ''; this.update(); this.validate(); }} />
        </>;
        return <div className='kh-form'>
            {field('kh-current', 'Current password', this.current, v => this.current = v, 'current-password')}
            {field('kh-new', 'New password', this.fresh, v => this.fresh = v, 'new-password')}
            {field('kh-repeat', 'Repeat new password', this.repeat, v => this.repeat = v, 'new-password')}
            <p>You stay signed in here. Other devices are signed out.</p>
            {this.error && <p className='kh-error' role='alert'>{this.error}</p>}
        </div>;
    }
}
