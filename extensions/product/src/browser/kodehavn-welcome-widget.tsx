// SPDX-License-Identifier: Apache-2.0
import { codicon } from '@theia/core/lib/browser';
import { inject, injectable } from '@theia/core/shared/inversify';
import * as React from '@theia/core/shared/react';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';
import { START_TOUR } from './onboarding/onboarding-contribution.js';
import { KodehavnWorkspaceCommands } from './workspaces/workspace-contribution.js';
import { KodehavnWorkspace, WorkspaceStore } from './workspaces/workspace-store.js';

const actions = [
    { icon: 'folder-opened', title: 'Open Folder', detail: 'Work in a folder without creating a workspace', command: 'workspace:openWorkspace' },
    { icon: 'repo-clone', title: 'Clone from GitHub', detail: 'Copy a repository to this computer', command: 'git.clone' },
    { icon: 'key', title: 'Connect an AI', detail: 'Set up Claude, OpenAI, Gemini or Ollama', command: 'ai-chat-ui.show-settings' },
    { icon: 'compass', title: 'Take the Tour', detail: 'See where everything is in two minutes', command: START_TOUR.id }
];

/** Kodehavn's start page. Replaces the one from Theia. */
@injectable()
export class KodehavnWelcomeWidget extends GettingStartedWidget {

    @inject(WorkspaceStore)
    protected readonly store: WorkspaceStore;

    protected workspaces: KodehavnWorkspace[] = [];

    protected override async doInit(): Promise<void> {
        this.toDispose.push(this.store.onDidChange(() => this.loadWorkspaces()));
        await Promise.all([super.doInit(), this.loadWorkspaces()]);
    }

    protected async loadWorkspaces(): Promise<void> {
        await this.workspaceService.ready;
        this.workspaces = await this.store.list();
        this.update();
    }

    protected override render(): React.ReactNode {
        if (this.walkthroughService.selectedWalkthrough) {
            return this.renderSelectedWalkthrough();
        }
        return <div className='kh-welcome'>
            <header className='kh-header'>
                <div className='kh-logo' aria-hidden='true' />
                <div>
                    <h1>Kodehavn</h1>
                    <p>Version {this.applicationInfo?.version ?? '–'}</p>
                </div>
            </header>
            <section aria-labelledby='kh-workspaces'>
                <h2 id='kh-workspaces'>Workspaces</h2>
                <div className='kh-grid'>
                    {this.workspaces.map(workspace => this.renderWorkspace(workspace))}
                    <button type='button' className='kh-card kh-card-new' onClick={() => this.run(KodehavnWorkspaceCommands.NEW.id)}>
                        <i className={codicon('add')} aria-hidden='true' />
                        <span className='kh-card-title'>New Workspace</span>
                        <span className='kh-card-detail'>Give it a name and add your project folders</span>
                    </button>
                </div>
            </section>
            <section aria-labelledby='kh-start'>
                <h2 id='kh-start'>Start</h2>
                <div className='kh-grid kh-grid-pairs'>
                    {actions.map(action => <button key={action.command} type='button' className='kh-card' onClick={() => this.run(action.command)}>
                        <i className={codicon(action.icon)} aria-hidden='true' />
                        <span className='kh-card-title'>{action.title}</span>
                        <span className='kh-card-detail'>{action.detail}</span>
                    </button>)}
                </div>
            </section>
            <div className='kh-preferences'>{this.renderPreferences()}</div>
        </div>;
    }

    protected renderWorkspace(workspace: KodehavnWorkspace): React.ReactNode {
        const folders = workspace.folders.join(', ') || 'No folders';
        return <div key={workspace.uri.toString()} className='kh-workspace'>
            <button type='button' className='kh-card' disabled={workspace.isOpen} onClick={() => this.store.open(workspace.uri)}>
                <i className={codicon('folder-library')} aria-hidden='true' />
                <span className='kh-card-title'>{workspace.name}</span>
                <span className='kh-card-detail' title={folders}>{workspace.isOpen ? 'Open now' : folders}</span>
            </button>
            {!workspace.isOpen && <div className='kh-workspace-tools'>
                <button type='button' title='Rename' aria-label={`Rename ${workspace.name}`} onClick={() => this.run(KodehavnWorkspaceCommands.RENAME.id, workspace)}>
                    <i className={codicon('edit')} aria-hidden='true' />
                </button>
                <button type='button' title='Remove' aria-label={`Remove ${workspace.name}`} onClick={() => this.run(KodehavnWorkspaceCommands.REMOVE.id, workspace)}>
                    <i className={codicon('trash')} aria-hidden='true' />
                </button>
            </div>}
        </div>;
    }

    protected async run(command: string, ...args: unknown[]): Promise<void> {
        try {
            await this.commandRegistry.executeCommand(command, ...args);
        } catch (error) {
            this.logger.error(`Kodehavn: command ${command} failed`, error);
        }
    }
}
