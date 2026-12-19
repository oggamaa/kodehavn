// SPDX-License-Identifier: Apache-2.0
import { codicon } from '@theia/core/lib/browser';
import { nls } from '@theia/core/lib/common/nls';
import { injectable } from '@theia/core/shared/inversify';
import * as React from '@theia/core/shared/react';
import { GettingStartedWidget } from '@theia/getting-started/lib/browser/getting-started-widget';

interface StartAction {
    icon: string;
    title: string;
    detail: string;
    command: string;
}

/** Startseite von Kodehavn. Ersetzt die Standard-Startseite von Theia. */
@injectable()
export class KodehavnWelcomeWidget extends GettingStartedWidget {

    protected readonly actions: StartAction[] = [
        {
            icon: 'folder-opened',
            title: nls.localize('kodehavn/openProject', 'Projekt öffnen'),
            detail: nls.localize('kodehavn/openProjectDetail', 'Einen Ordner auf diesem Rechner als Workspace öffnen'),
            command: 'workspace:openWorkspace'
        },
        {
            icon: 'repo-clone',
            title: nls.localize('kodehavn/clone', 'Von GitHub holen'),
            detail: nls.localize('kodehavn/cloneDetail', 'Ein Repository klonen und darin weiterarbeiten'),
            command: 'git.clone'
        },
        {
            icon: 'comment-discussion',
            title: nls.localize('kodehavn/chat', 'Mit der KI arbeiten'),
            detail: nls.localize('kodehavn/chatDetail', 'Den KI-Chat öffnen und gemeinsam coden'),
            command: 'aiChat:toggle'
        },
        {
            icon: 'key',
            title: nls.localize('kodehavn/providers', 'KI verbinden'),
            detail: nls.localize('kodehavn/providersDetail', 'Claude, ChatGPT, Gemini oder Ollama einrichten'),
            command: 'ai-chat-ui.show-settings'
        }
    ];

    protected override render(): React.ReactNode {
        if (this.walkthroughService.selectedWalkthrough) {
            return this.renderSelectedWalkthrough();
        }
        return <div className='kh-welcome'>
            <header className='kh-header'>
                <div className='kh-logo' aria-hidden='true' />
                <div>
                    <h1>Kodehavn</h1>
                    <p>{nls.localize('kodehavn/version', 'Version {0}', this.applicationInfo?.version ?? '–')}</p>
                </div>
            </header>
            <div className='kh-actions'>
                {this.actions.map(action =>
                    <button key={action.command} type='button' className='kh-action' onClick={() => this.run(action.command)}>
                        <i className={codicon(action.icon)} aria-hidden='true' />
                        <span className='kh-action-title'>{action.title}</span>
                        <span className='kh-action-detail'>{action.detail}</span>
                    </button>
                )}
            </div>
            {this.renderRecentWorkspaces()}
            <div className='kh-preferences'>{this.renderPreferences()}</div>
        </div>;
    }

    protected async run(command: string): Promise<void> {
        try {
            await this.commandRegistry.executeCommand(command);
        } catch (error) {
            this.logger.error(`Kodehavn: Befehl ${command} ist fehlgeschlagen`, error);
        }
    }
}
