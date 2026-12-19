// SPDX-License-Identifier: Apache-2.0
import {
    CommonMenus, ConfirmDialog, FrontendApplicationContribution, QuickInputService, SingleTextInputDialog, StatusBar, StatusBarAlignment
} from '@theia/core/lib/browser';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { MessageService } from '@theia/core/lib/common/message-service';
import URI from '@theia/core/lib/common/uri';
import { inject, injectable } from '@theia/core/shared/inversify';
import { FileDialogService } from '@theia/filesystem/lib/browser';
import { WorkspaceService } from '@theia/workspace/lib/browser';
import { NewWorkspaceDialog } from './new-workspace-dialog.js';
import { KodehavnWorkspace, WorkspaceStore } from './workspace-store.js';

export namespace KodehavnWorkspaceCommands {
    const category = 'Kodehavn';
    export const NEW: Command = { id: 'kodehavn.workspace.new', category, label: 'New Workspace…' };
    export const SWITCH: Command = { id: 'kodehavn.workspace.switch', category, label: 'Switch Workspace…' };
    export const RENAME: Command = { id: 'kodehavn.workspace.rename' };
    export const REMOVE: Command = { id: 'kodehavn.workspace.remove' };
}

@injectable()
export class KodehavnWorkspaceContribution implements CommandContribution, MenuContribution, FrontendApplicationContribution {

    @inject(WorkspaceStore) protected readonly store: WorkspaceStore;
    @inject(WorkspaceService) protected readonly workspaceService: WorkspaceService;
    @inject(FileDialogService) protected readonly fileDialog: FileDialogService;
    @inject(QuickInputService) protected readonly quickInput: QuickInputService;
    @inject(MessageService) protected readonly messages: MessageService;
    @inject(StatusBar) protected readonly statusBar: StatusBar;

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(KodehavnWorkspaceCommands.NEW, { execute: () => this.guard(() => this.createWorkspace()) });
        commands.registerCommand(KodehavnWorkspaceCommands.SWITCH, { execute: () => this.guard(() => this.switchWorkspace()) });
        commands.registerCommand(KodehavnWorkspaceCommands.RENAME, { execute: (w: KodehavnWorkspace) => this.guard(() => this.renameWorkspace(w)) });
        commands.registerCommand(KodehavnWorkspaceCommands.REMOVE, { execute: (w: KodehavnWorkspace) => this.guard(() => this.removeWorkspace(w)) });
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(CommonMenus.FILE_OPEN, { commandId: KodehavnWorkspaceCommands.NEW.id, order: 'a00' });
        menus.registerMenuAction(CommonMenus.FILE_OPEN, { commandId: KodehavnWorkspaceCommands.SWITCH.id, order: 'a01' });
    }

    onStart(): void {
        this.updateStatusBar();
        this.workspaceService.onWorkspaceChanged(() => this.updateStatusBar());
        this.workspaceService.onWorkspaceLocationChanged(() => this.updateStatusBar());
    }

    protected async updateStatusBar(): Promise<void> {
        await this.workspaceService.ready;
        const current = this.workspaceService.workspace;
        await this.statusBar.setElement('kodehavn-workspace', {
            text: `$(folder-library) ${current ? current.resource.path.name : 'No workspace'}`,
            tooltip: 'Switch workspace',
            alignment: StatusBarAlignment.LEFT,
            priority: 10_000,
            command: KodehavnWorkspaceCommands.SWITCH.id
        });
    }

    protected async createWorkspace(): Promise<void> {
        const input = await new NewWorkspaceDialog({
            // Start with what is open, so a plain folder can be turned into a workspace.
            folders: (await this.workspaceService.roots).map(root => root.resource),
            pickFolders: () => this.pickFolders(),
            validateName: name => this.store.validateName(name)
        }).open();
        if (input) {
            this.store.open(await this.store.create(input.name, input.folders));
        }
    }

    protected async pickFolders(): Promise<URI[]> {
        const picked = await this.fileDialog.showOpenDialog({
            title: 'Add Project Folder', openLabel: 'Add', canSelectFiles: false, canSelectFolders: true, canSelectMany: true
        });
        return !picked ? [] : Array.isArray(picked) ? picked : [picked];
    }

    protected async switchWorkspace(): Promise<void> {
        const workspaces = await this.store.list();
        const picked = await this.quickInput.showQuickPick([
            ...workspaces.map(workspace => ({
                label: workspace.name,
                description: workspace.isOpen ? 'Open now' : workspace.folders.join(', '),
                iconClasses: ['codicon', 'codicon-folder-library'],
                run: () => workspace.isOpen ? undefined : this.store.open(workspace.uri)
            })),
            { label: 'New Workspace…', description: '', iconClasses: ['codicon', 'codicon-add'], run: () => this.createWorkspace() }
        ], { placeholder: 'Choose a workspace' });
        await picked?.run();
    }

    protected async renameWorkspace(workspace: KodehavnWorkspace): Promise<void> {
        const name = await new SingleTextInputDialog({
            title: 'Rename Workspace',
            initialValue: workspace.name,
            confirmButtonLabel: 'Rename',
            validate: value => this.store.validateName(value, workspace.name)
        }).open();
        if (name && name.trim() !== workspace.name) {
            await this.store.rename(workspace, name);
        }
    }

    protected async removeWorkspace(workspace: KodehavnWorkspace): Promise<void> {
        const confirmed = await new ConfirmDialog({
            title: `Remove "${workspace.name}"?`,
            msg: 'This removes the workspace from Kodehavn. Your project folders and files stay where they are.',
            ok: 'Remove'
        }).open();
        if (confirmed) {
            await this.store.remove(workspace);
        }
    }

    protected async guard(action: () => Promise<void>): Promise<void> {
        try {
            await action();
        } catch (error) {
            this.messages.error(`That did not work: ${error instanceof Error ? error.message : error}`);
        }
    }
}
