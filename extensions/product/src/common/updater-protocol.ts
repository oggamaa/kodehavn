export const UPDATER_PATH = '/services/kodehavn-updater';
export const RELEASES_URL = 'https://github.com/oggamaa/kodehavn/releases';

export type UpdateMode = 'automatic' | 'ask' | 'off';

export interface UpdateState {
    phase: 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'failed' | 'unsupported';
    version?: string;
    manual?: boolean;
}

export const Updater = Symbol('Updater');
export interface Updater {
    setClient(client: UpdaterClient | undefined): void;
    getState(): Promise<UpdateState>;
    setMode(mode: UpdateMode): Promise<void>;
    check(): Promise<UpdateState>;
    download(): Promise<void>;
    restart(): Promise<void>;
}

export interface UpdaterClient {
    onStateChanged(state: UpdateState): void;
}
