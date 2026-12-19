// SPDX-License-Identifier: Apache-2.0
import { CommonMenus, FrontendApplicationContribution, StatusBar, StatusBarAlignment } from '@theia/core/lib/browser';
import { WindowService } from '@theia/core/lib/browser/window/window-service';
import { ApplicationServer } from '@theia/core/lib/common/application-protocol';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { Emitter } from '@theia/core/lib/common/event';
import { StopReason } from '@theia/core/lib/common/frontend-application-state';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { MessageService } from '@theia/core/lib/common/message-service';
import { PreferenceSchema, PreferenceService } from '@theia/core/lib/common/preferences';
import { inject, injectable } from '@theia/core/shared/inversify';
import { RELEASES_URL, UpdateMode, Updater, UpdaterClient, UpdateState } from '../common/updater-protocol.js';

const MODE = 'kodehavn.updates.mode';
const STATUS_ITEM = 'kodehavn-update';
const ANNOUNCED = 'kodehavn.update.announced';
const LAST_VERSION = 'kodehavn.lastVersion';

export const updaterPreferences: PreferenceSchema = {
    properties: {
        [MODE]: {
            type: 'string',
            enum: ['automatic', 'ask', 'off'],
            enumDescriptions: [
                'Download new versions in the background and install them at the next restart.',
                'Tell me about new versions and let me decide.',
                'Never check automatically. "Check for Updates" in the Help menu still works.'
            ],
            default: 'automatic',
            description: 'How Kodehavn updates itself.'
        }
    }
};

const CHECK: Command = { id: 'kodehavn.update.check', category: 'Kodehavn', label: 'Check for Updates…' };
const SHOW: Command = { id: 'kodehavn.update.show' };

@injectable()
export class UpdaterClientImpl implements UpdaterClient {
    protected readonly emitter = new Emitter<UpdateState>();
    readonly onDidChange = this.emitter.event;

    onStateChanged(state: UpdateState): void {
        this.emitter.fire(state);
    }
}

@injectable()
export class UpdaterContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution {

    @inject(Updater) protected readonly updater: Updater;
    @inject(UpdaterClientImpl) protected readonly client: UpdaterClientImpl;
    @inject(ApplicationServer) protected readonly application: ApplicationServer;
    @inject(MessageService) protected readonly messages: MessageService;
    @inject(PreferenceService) protected readonly preferences: PreferenceService;
    @inject(StatusBar) protected readonly statusBar: StatusBar;
    @inject(WindowService) protected readonly windows: WindowService;

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(CHECK, { execute: () => this.checkNow() });
        commands.registerCommand(SHOW, { execute: async () => this.prompt(await this.updater.getState()) });
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(CommonMenus.HELP, { commandId: CHECK.id, order: 'a01' });
    }

    onStart(): void {
        this.connect();
    }

    protected async connect(): Promise<void> {
        this.client.onDidChange(state => this.update(state));
        await this.preferences.ready;
        const sendMode = () => this.updater.setMode(this.preferences.get<UpdateMode>(MODE, 'automatic'));
        this.preferences.onPreferenceChanged(event => {
            if (event.preferenceName === MODE) {
                sendMode();
            }
        });
        await sendMode();
        this.update(await this.updater.getState());
        await this.announceNewVersion();
    }

    protected update(state: UpdateState): void {
        const waiting = state.phase === 'ready' || state.phase === 'available';
        if (state.phase === 'downloading' || waiting) {
            this.statusBar.setElement(STATUS_ITEM, {
                text: state.phase === 'downloading' ? '$(sync~spin) Downloading update' : state.phase === 'ready' ? '$(cloud-download) Restart to update' : '$(cloud-download) Update available',
                tooltip: `Kodehavn ${state.version}`,
                alignment: StatusBarAlignment.RIGHT,
                priority: 10_000,
                command: waiting ? SHOW.id : undefined
            });
        } else {
            this.statusBar.removeElement(STATUS_ITEM);
        }
        // In automatic mode the download starts right away, so only the finished update is worth a message.
        const automatic = this.preferences.get(MODE, 'automatic') === 'automatic';
        if (state.phase === 'ready' || (state.phase === 'available' && (state.manual || !automatic))) {
            // Switching workspaces reloads the window. Do not show the same message again.
            const key = `${state.phase} ${state.version}`;
            if (window.sessionStorage.getItem(ANNOUNCED) !== key) {
                window.sessionStorage.setItem(ANNOUNCED, key);
                this.prompt(state);
            }
        }
    }

    protected async prompt(state: UpdateState): Promise<void> {
        const notes = 'What\'s New';
        const [text, action] = state.phase === 'ready'
            ? [`Kodehavn ${state.version} is ready. It installs when you restart.`, 'Restart Now']
            : state.phase === 'available'
                ? [`Kodehavn ${state.version} is available.`, state.manual ? 'Open Download Page' : 'Download']
                : [];
        if (!text || !action) {
            return;
        }
        const choice = await this.messages.info(text, { timeout: 0 }, action, notes, 'Later');
        if (choice === notes || choice === 'Open Download Page') {
            this.windows.openNewWindow(`${RELEASES_URL}/tag/v${state.version}`, { external: true });
        } else if (choice === 'Download') {
            await this.updater.download();
        } else if (choice === 'Restart Now' && await this.windows.isSafeToShutDown(StopReason.Restart)) {
            await this.updater.restart();
        }
    }

    protected async checkNow(): Promise<void> {
        const state = await this.updater.check();
        switch (state.phase) {
            case 'none': {
                const info = await this.application.getApplicationInfo();
                this.messages.info(`Kodehavn ${info?.version ?? ''} is the latest version.`);
                break;
            }
            case 'failed':
                this.messages.warn('Could not check for updates. Check your internet connection and try again.');
                break;
            case 'unsupported':
                this.messages.info('Updates only work in the installed app.');
                break;
            case 'downloading':
                this.messages.info(`Kodehavn ${state.version} is downloading. You will be told when it is ready.`);
                break;
            default:
                this.prompt(state);
        }
    }

    /** Says once that an update was installed. Stays quiet on the very first start. */
    protected async announceNewVersion(): Promise<void> {
        const version = (await this.application.getApplicationInfo())?.version;
        const last = window.localStorage.getItem(LAST_VERSION);
        if (!version || version === last) {
            return;
        }
        window.localStorage.setItem(LAST_VERSION, version);
        if (last && await this.messages.info(`Kodehavn was updated to version ${version}.`, 'What\'s New')) {
            this.windows.openNewWindow(`${RELEASES_URL}/tag/v${version}`, { external: true });
        }
    }
}
