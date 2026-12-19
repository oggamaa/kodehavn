// SPDX-License-Identifier: Apache-2.0

export const UPDATER_PATH = '/services/kodehavn-updater';
export const RELEASES_URL = 'https://github.com/oggamaa/kodehavn/releases';

/** `automatic` downloads in the background, `ask` only reports new versions, `off` never checks by itself. */
export type UpdateMode = 'automatic' | 'ask' | 'off';

export interface UpdateState {
    phase: 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'failed' | 'unsupported';
    /** The new version, as soon as one is known. */
    version?: string;
    /** This installation cannot replace itself, so the user has to download the new version. */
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
