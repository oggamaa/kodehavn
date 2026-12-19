// SPDX-License-Identifier: Apache-2.0
import { app } from '@theia/core/electron-shared/electron';
import { ElectronMainApplicationContribution } from '@theia/core/lib/electron-main/electron-main-application';
import { injectable } from '@theia/core/shared/inversify';
import electronUpdater from 'electron-updater';
import { UpdateMode, Updater, UpdaterClient, UpdateState } from '../common/updater-protocol.js';

const FIRST_CHECK = 10_000;
const INTERVAL = 4 * 60 * 60 * 1000;

/** Checks GitHub Releases, downloads new versions and installs them when the app quits. */
@injectable()
export class UpdaterService implements Updater, ElectronMainApplicationContribution {

    protected readonly clients = new Set<UpdaterClient>();
    protected state: UpdateState = { phase: 'idle' };
    protected mode: UpdateMode | undefined;
    protected timer: NodeJS.Timeout | undefined;
    protected running: Promise<UpdateState> | undefined;

    /**
     * macOS only accepts updates for apps with an Apple signature, which Kodehavn does not have yet.
     * On Linux only the AppImage can replace itself.
     */
    protected readonly manual = process.platform === 'darwin' || (process.platform === 'linux' && !process.env.APPIMAGE);

    // Read lazily: accessing `autoUpdater` creates the platform updater, which needs the packaged app.
    protected get updater(): electronUpdater.AppUpdater {
        return electronUpdater.autoUpdater;
    }

    onStart(): void {
        if (!app.isPackaged) {
            this.state = { phase: 'unsupported' };
            return;
        }
        this.updater.autoDownload = false;
        this.updater.autoInstallOnAppQuit = !this.manual;
        this.updater.on('update-downloaded', info => this.setState({ phase: 'ready', version: info.version }));
        // Every failure also rejects the call that caused it. Without a listener, Node would stop the app.
        this.updater.on('error', error => console.warn('Kodehavn update:', error.message));
    }

    onStop(): void {
        clearTimeout(this.timer);
    }

    setClient(client: UpdaterClient | undefined): void {
        if (client) {
            this.clients.add(client);
        }
    }

    removeClient(client: UpdaterClient): void {
        this.clients.delete(client);
    }

    async getState(): Promise<UpdateState> {
        return this.state;
    }

    async setMode(mode: UpdateMode): Promise<void> {
        // Every window reports the setting when it opens. Only react when it really changes.
        if (mode !== this.mode) {
            this.mode = mode;
            clearTimeout(this.timer);
            if (mode !== 'off') {
                this.schedule(FIRST_CHECK);
            }
        }
    }

    check(): Promise<UpdateState> {
        this.running ??= this.doCheck().finally(() => this.running = undefined);
        return this.running;
    }

    async download(): Promise<void> {
        if (this.state.phase !== 'available' || this.manual) {
            return;
        }
        const { version } = this.state;
        this.setState({ phase: 'downloading', version });
        try {
            await this.updater.downloadUpdate();
        } catch {
            this.setState({ phase: 'failed', version });
        }
    }

    async restart(): Promise<void> {
        if (this.state.phase === 'ready') {
            // Install without the setup wizard, then start the new version.
            this.updater.quitAndInstall(true, true);
        }
    }

    protected schedule(delay: number): void {
        this.timer = setTimeout(async () => {
            await this.check();
            this.schedule(INTERVAL);
        }, delay);
    }

    protected async doCheck(): Promise<UpdateState> {
        if (['unsupported', 'downloading', 'ready'].includes(this.state.phase)) {
            return this.state;
        }
        this.setState({ phase: 'checking' });
        try {
            const result = await this.updater.checkForUpdates();
            if (!result?.isUpdateAvailable) {
                this.setState({ phase: 'none' });
            } else {
                this.setState({ phase: 'available', version: result.updateInfo.version, manual: this.manual });
                if (this.mode === 'automatic') {
                    this.download();
                }
            }
        } catch {
            this.setState({ phase: 'failed' });
        }
        return this.state;
    }

    protected setState(state: UpdateState): void {
        this.state = state;
        this.clients.forEach(client => client.onStateChanged(state));
    }
}
