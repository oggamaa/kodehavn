import { codicon, DialogError } from '@theia/core/lib/browser';
import { ReactDialog } from '@theia/core/lib/browser/dialogs/react-dialog';
import * as React from '@theia/core/shared/react';
import { authClient } from './auth-client.js';

export function RecoveryCodes({ codes, username }: { codes: string[], username: string }): React.ReactElement {
    const [copied, setCopied] = React.useState(false);
    const text = `Kodehavn recovery codes for ${username}\nEach code works once.\n\n${codes.join('\n')}\n`;
    const download = () => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        link.download = `kodehavn-recovery-codes-${username}.txt`;
        link.click();
        URL.revokeObjectURL(link.href);
    };
    return <>
        <p>If you lose your phone, sign in with one of these codes. Each code works once. Keep them somewhere safe, like a password manager.</p>
        <ol className='kh-codes'>{codes.map(code => <li key={code}><code>{code}</code></li>)}</ol>
        <div className='kh-row'>
            <button type='button' className='theia-button secondary' onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}>
                <i className={codicon(copied ? 'check' : 'copy')} aria-hidden='true' /> {copied ? 'Copied' : 'Copy'}
            </button>
            <button type='button' className='theia-button secondary' onClick={download}>
                <i className={codicon('desktop-download')} aria-hidden='true' /> Download
            </button>
        </div>
    </>;
}

export class TwoFactorSetupDialog extends ReactDialog<boolean> {

    protected secret = '';
    protected qr = '';
    protected code = '';
    protected codes: string[] = [];
    protected saved = false;
    protected error = '';
    protected busy = false;

    constructor(protected readonly username: string) {
        super({ title: 'Turn On Two-Factor Sign-In' });
        this.addClass('kh-account-dialog');
        this.appendCloseButton('Cancel');
        this.appendAcceptButton('Verify');
        this.start();
    }

    get value(): boolean {
        return this.codes.length > 0;
    }

    protected async start(): Promise<void> {
        try {
            ({ secret: this.secret, qr: this.qr } = await authClient.startTwoFactor());
        } catch (error) {
            this.error = (error as Error).message;
        }
        this.update();
        window.setTimeout(() => this.node.querySelector<HTMLInputElement>('#kh-2fa-code')?.focus(), 50);
    }

    protected override async isValid(): Promise<DialogError> {
        if (this.codes.length) {
            return this.saved ? '' : { message: '', result: false };
        }
        return /^\d{6}$/.test(this.code.replace(/\s/g, '')) ? '' : { message: '', result: false };
    }

    protected override async accept(): Promise<void> {
        if (this.codes.length) {
            if (this.saved) {
                super.accept();
            }
            return;
        }
        if (this.busy || await this.isValid() !== '') {
            return;
        }
        this.busy = true;
        this.error = '';
        this.update();
        try {
            this.codes = await authClient.enableTwoFactor(this.code.replace(/\s/g, ''));
            this.titleNode.textContent = 'Save Your Recovery Codes';
            if (this.closeButton) {
                this.closeButton.style.display = 'none';
            }
            this.closeCrossNode.style.display = 'none';
            if (this.acceptButton) {
                this.acceptButton.textContent = 'Done';
            }
        } catch (error) {
            this.error = (error as Error).message;
        } finally {
            this.busy = false;
            this.update();
            this.validate();
        }
    }

    protected override handleEscape(event: KeyboardEvent): boolean | void {
        return this.codes.length ? false : super.handleEscape(event);
    }

    protected render(): React.ReactNode {
        if (this.codes.length) {
            return <div className='kh-form'>
                <p className='kh-success'><i className={codicon('check')} aria-hidden='true' /> Two-factor sign-in is on.</p>
                <RecoveryCodes codes={this.codes} username={this.username} />
                <label className='kh-check'>
                    <input type='checkbox' checked={this.saved} onChange={e => { this.saved = e.target.checked; this.update(); this.validate(); }} />
                    I saved my recovery codes
                </label>
            </div>;
        }
        return <div className='kh-form'>
            <p>After your password, Kodehavn will ask for a code from an authenticator app, such as Google Authenticator, Microsoft Authenticator or 1Password.</p>
            <span className='kh-form-label'>1. Scan this code with the app</span>
            <div className='kh-qr'>{this.qr ? <img src={this.qr} alt='QR code for your authenticator app' width={176} height={176} /> : <span className='kh-qr-placeholder' />}</div>
            {this.secret && <p className='kh-secret'>Cannot scan it? Enter this key in the app: <code>{this.secret.match(/.{1,4}/g)!.join(' ')}</code></p>}
            <label htmlFor='kh-2fa-code'>2. Enter the 6-digit code the app shows</label>
            <input id='kh-2fa-code' className='theia-input' inputMode='numeric' autoComplete='one-time-code' maxLength={7} value={this.code}
                onChange={e => { this.code = e.target.value; this.error = ''; this.update(); this.validate(); }} />
            {this.error && <p className='kh-error' role='alert'>{this.error}</p>}
        </div>;
    }
}

export class PasswordPromptDialog extends ReactDialog<string> {

    protected password = '';
    protected error = '';
    protected busy = false;

    constructor(title: string, protected readonly message: string, confirm: string, protected readonly action: (password: string) => Promise<void>) {
        super({ title });
        this.addClass('kh-account-dialog');
        this.appendCloseButton('Cancel');
        this.appendAcceptButton(confirm);
        this.update();
        window.setTimeout(() => this.node.querySelector<HTMLInputElement>('#kh-confirm-password')?.focus(), 50);
    }

    get value(): string {
        return this.password;
    }

    protected override async isValid(): Promise<DialogError> {
        return this.password ? '' : { message: '', result: false };
    }

    protected override async accept(): Promise<void> {
        if (this.busy || !this.password) {
            return;
        }
        this.busy = true;
        this.error = '';
        this.update();
        try {
            await this.action(this.password);
            super.accept();
        } catch (error) {
            this.error = (error as Error).message;
        } finally {
            this.busy = false;
            this.update();
        }
    }

    protected render(): React.ReactNode {
        return <div className='kh-form'>
            <p>{this.message}</p>
            <label htmlFor='kh-confirm-password'>Password</label>
            <input id='kh-confirm-password' className='theia-input' type='password' autoComplete='current-password' maxLength={200} value={this.password}
                onChange={e => { this.password = e.target.value; this.error = ''; this.update(); this.validate(); }} />
            {this.error && <p className='kh-error' role='alert'>{this.error}</p>}
        </div>;
    }
}

export class RecoveryCodesDialog extends ReactDialog<void> {
    constructor(protected readonly codes: string[], protected readonly username: string) {
        super({ title: 'New Recovery Codes' });
        this.addClass('kh-account-dialog');
        this.appendAcceptButton('Done');
        this.update();
    }

    get value(): void {
        return undefined;
    }

    protected render(): React.ReactNode {
        return <div className='kh-form'>
            <p className='kh-success'>Your old recovery codes no longer work.</p>
            <RecoveryCodes codes={this.codes} username={this.username} />
        </div>;
    }
}
