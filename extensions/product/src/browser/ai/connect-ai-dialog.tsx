import { codicon, DialogError } from '@theia/core/lib/browser';
import { ReactDialog } from '@theia/core/lib/browser/dialogs/react-dialog';
import { Message } from '@theia/core/lib/browser/widgets';
import * as React from '@theia/core/shared/react';
import { AiProbeResult, ProbedModel } from '../../common/ai-probe-protocol.js';
import { ProviderInfo, providers, recommendedModel } from './providers.js';

export interface ConnectAiChoice {
    provider: ProviderInfo;
    credential: string;
    model: string;
    models: ProbedModel[];
}

export interface ConnectAiDialogOptions {
    ollamaHost: string;
    probe(provider: ProviderInfo, credential: string): Promise<AiProbeResult>;
    openLink(url: string): void;
    openAdvanced(): void;
}

export class ConnectAiDialog extends ReactDialog<ConnectAiChoice | undefined> {

    protected provider: ProviderInfo = providers[0];
    protected credentials = new Map<string, string>();
    protected models: ProbedModel[] = [];
    protected model = '';
    protected busy = false;
    protected error = '';
    protected revealed = false;

    constructor(protected readonly options: ConnectAiDialogOptions) {
        super({ title: 'Connect an AI' });
        this.credentials.set('ollama', options.ollamaHost);
        this.addClass('kh-connect-dialog');
        this.appendCloseButton('Cancel');
        this.appendAcceptButton('Use This Model');
        this.update();
    }

    get value(): ConnectAiChoice | undefined {
        return this.model ? { provider: this.provider, credential: this.credential.trim(), model: this.model, models: this.models } : undefined;
    }

    protected get credential(): string {
        return this.credentials.get(this.provider.id) ?? '';
    }

    protected override async isValid(value: ConnectAiChoice | undefined): Promise<DialogError> {
        return value ? '' : { message: '', result: false };
    }

    protected override onActivateRequest(message: Message): void {
        window.setTimeout(() => this.node.querySelector<HTMLElement>('.kh-provider[aria-checked="true"]')?.focus(), 50);
    }

    protected override handleEnter(event: KeyboardEvent): boolean | void {
        if (event.target instanceof HTMLInputElement && event.target.id === 'kh-ai-credential') {
            this.connect();
            return false;
        }
        if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLSelectElement) {
            return false;
        }
        return super.handleEnter(event);
    }

    protected render(): React.ReactNode {
        const provider = this.provider;
        const isOllama = provider.id === 'ollama';
        return <div className='kh-form kh-connect'>
            <div className='kh-providers' role='radiogroup' aria-label='Provider'>
                {providers.map(p => <button key={p.id} type='button' role='radio' aria-checked={p === provider}
                    className={`kh-provider${p === provider ? ' selected' : ''}`} onClick={() => this.selectProvider(p)}>
                    <i className={codicon(p.icon)} aria-hidden='true' />
                    <span className='kh-provider-name'>{p.name}</span>
                    <span className='kh-provider-detail'>{p.detail}</span>
                </button>)}
            </div>

            <label htmlFor='kh-ai-credential'>{isOllama ? 'Ollama address' : 'API key'}</label>
            <div className='kh-credential'>
                <input id='kh-ai-credential' className='theia-input' spellCheck={false} autoComplete='off'
                    type={isOllama || this.revealed ? 'text' : 'password'}
                    placeholder={isOllama ? 'http://localhost:11434' : provider.keyHint}
                    value={this.credential} onChange={event => this.setCredential(event.target.value)} />
                {!isOllama && <button type='button' className='kh-icon-button' aria-label={this.revealed ? 'Hide key' : 'Show key'}
                    title={this.revealed ? 'Hide key' : 'Show key'} onClick={() => { this.revealed = !this.revealed; this.update(); }}>
                    <i className={codicon(this.revealed ? 'eye-closed' : 'eye')} aria-hidden='true' />
                </button>}
                <button type='button' className='theia-button secondary' disabled={this.busy || !this.credential.trim()} onClick={() => this.connect()}>
                    {this.busy ? 'Connecting…' : this.models.length ? 'Reconnect' : 'Connect'}
                </button>
            </div>
            <p className='kh-hint'>
                {isOllama
                    ? <>Ollama runs models on your own hardware. Install it from <a href='#' onClick={e => this.link(e, 'https://ollama.com/download')}>ollama.com</a>, then download a model with <code>ollama pull llama3.2</code>.</>
                    : <>No key yet? <a href='#' onClick={e => this.link(e, provider.keyUrl!)}>Create one at {provider.name}</a>. Usage is billed by {provider.name === 'Claude' ? 'Anthropic' : provider.name === 'Gemini' ? 'Google' : provider.name}, and the key is saved in your Kodehavn settings on this device.</>}
            </p>

            {this.error && <p className='kh-error' role='alert'><i className={codicon('warning')} aria-hidden='true' /> {this.error}</p>}

            {this.models.length > 0 && <>
                <label htmlFor='kh-ai-model'>Model</label>
                <select id='kh-ai-model' className='theia-select' value={this.model}
                    onChange={event => { this.model = event.target.value; this.refresh(); }}>
                    {this.models.map(m => <option key={m.id} value={m.id}>{m.label}{m.id === this.recommended ? ' (recommended)' : ''}</option>)}
                </select>
                <p className='kh-success'><i className={codicon('check')} aria-hidden='true' /> Connected. {this.models.length} {this.models.length === 1 ? 'model' : 'models'} available.</p>
            </>}

            <a href='#' className='kh-advanced' onClick={e => { e.preventDefault(); this.close(); this.options.openAdvanced(); }}>Advanced AI settings</a>
        </div>;
    }

    protected get recommended(): string | undefined {
        return recommendedModel(this.provider, this.models.map(m => m.id));
    }

    protected selectProvider(provider: ProviderInfo): void {
        if (provider !== this.provider) {
            this.provider = provider;
            this.reset();
            window.setTimeout(() => this.node.querySelector<HTMLInputElement>('#kh-ai-credential')?.focus());
        }
    }

    protected setCredential(value: string): void {
        this.credentials.set(this.provider.id, value);
        this.reset();
    }

    protected reset(): void {
        this.models = [];
        this.model = '';
        this.error = '';
        this.revealed = false;
        this.refresh();
    }

    protected async connect(): Promise<void> {
        if (this.busy || !this.credential.trim()) {
            return;
        }
        const provider = this.provider;
        const credential = this.credential;
        this.busy = true;
        this.error = '';
        this.update();
        let result: AiProbeResult;
        try {
            result = await this.options.probe(provider, credential);
        } catch {
            result = { models: [], error: 'Kodehavn could not run the check. Try again.' };
        }
        this.busy = false;
        if (provider !== this.provider || credential !== this.credential) {
            this.update();
            return;
        }
        this.models = result.models;
        this.error = result.error ?? '';
        this.model = this.recommended ?? '';
        this.refresh();
        if (this.models.length) {
            window.setTimeout(() => this.node.querySelector<HTMLElement>('.dialogControl .main')?.focus());
        }
    }

    protected link(event: React.MouseEvent, url: string): void {
        event.preventDefault();
        this.options.openLink(url);
    }

    protected refresh(): void {
        this.update();
        this.validate();
    }
}
