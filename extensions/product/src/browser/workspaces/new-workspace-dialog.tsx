// SPDX-License-Identifier: Apache-2.0
import { codicon, DialogError } from '@theia/core/lib/browser';
import { ReactDialog } from '@theia/core/lib/browser/dialogs/react-dialog';
import { Message } from '@theia/core/lib/browser/widgets';
import URI from '@theia/core/lib/common/uri';
import * as React from '@theia/core/shared/react';

export interface NewWorkspaceInput {
    name: string;
    folders: URI[];
}

export interface NewWorkspaceDialogOptions {
    folders: URI[];
    pickFolders(): Promise<URI[]>;
    validateName(name: string): Promise<string>;
}

export class NewWorkspaceDialog extends ReactDialog<NewWorkspaceInput> {

    protected name = '';
    protected folders: URI[];

    constructor(protected readonly options: NewWorkspaceDialogOptions) {
        super({ title: 'New Workspace' });
        this.folders = options.folders;
        this.addClass('kh-workspace-dialog');
        this.appendCloseButton('Cancel');
        this.appendAcceptButton('Create and Open');
        this.update();
    }

    get value(): NewWorkspaceInput {
        return { name: this.name.trim(), folders: this.folders };
    }

    protected override async isValid(value: NewWorkspaceInput, mode: 'open' | 'preview'): Promise<DialogError> {
        const message = await this.options.validateName(value.name);
        // Do not complain about an empty name before anything was typed.
        return message && mode === 'preview' && !this.name ? { message: '', result: false } : message;
    }

    protected override onActivateRequest(message: Message): void {
        // Not calling super: it would focus the disabled accept button. The input exists after React has rendered.
        window.setTimeout(() => this.node.querySelector<HTMLInputElement>('#kh-workspace-name')?.focus(), 50);
    }

    protected override handleEnter(event: KeyboardEvent): boolean | void {
        // Enter on a button must press that button, not submit the dialog.
        if (event.target instanceof HTMLButtonElement) {
            return false;
        }
        return super.handleEnter(event);
    }

    protected render(): React.ReactNode {
        return <div className='kh-form'>
            <label htmlFor='kh-workspace-name'>Name</label>
            <input id='kh-workspace-name' className='theia-input' type='text' spellCheck={false} maxLength={60}
                placeholder='Webshop' value={this.name}
                onChange={event => { this.name = event.target.value; this.refresh(); }} />
            <span className='kh-form-label'>Project folders</span>
            {this.folders.length
                ? <ul className='kh-folders'>
                    {this.folders.map(folder => <li key={folder.toString()}>
                        <i className={codicon('folder')} aria-hidden='true' />
                        <span title={folder.path.fsPath()}>{folder.path.fsPath()}</span>
                        <button type='button' aria-label={`Remove ${folder.path.base}`} title='Remove'
                            onClick={() => { this.folders = this.folders.filter(f => f !== folder); this.refresh(); }}>
                            <i className={codicon('close')} aria-hidden='true' />
                        </button>
                    </li>)}
                </ul>
                : <p>No folder yet. Kodehavn creates an empty one in your home directory, under Kodehavn/{this.name.trim() || 'name'}.</p>}
            <button type='button' className='theia-button secondary' onClick={() => this.addFolders()}>Add Folder…</button>
        </div>;
    }

    protected async addFolders(): Promise<void> {
        const picked = await this.options.pickFolders();
        const known = new Set(this.folders.map(folder => folder.toString()));
        this.folders = [...this.folders, ...picked.filter(folder => !known.has(folder.toString()))];
        this.refresh();
    }

    protected refresh(): void {
        this.update();
        this.validate();
    }
}
