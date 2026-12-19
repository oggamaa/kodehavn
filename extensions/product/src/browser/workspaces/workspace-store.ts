// SPDX-License-Identifier: Apache-2.0
import { Emitter } from '@theia/core/lib/common/event';
import { EnvVariablesServer } from '@theia/core/lib/common/env-variables';
import URI from '@theia/core/lib/common/uri';
import { inject, injectable } from '@theia/core/shared/inversify';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser';

const EXTENSION = '.theia-workspace';

export interface KodehavnWorkspace {
    name: string;
    uri: URI;
    folders: string[];
    isOpen: boolean;
}

/**
 * Named workspaces, each with one or more project folders. Every workspace is a regular Theia
 * workspace file, so open editors, layout and folder handling come from Theia.
 */
@injectable()
export class WorkspaceStore {

    @inject(EnvVariablesServer)
    protected readonly env: EnvVariablesServer;

    @inject(FileService)
    protected readonly files: FileService;

    @inject(WorkspaceService)
    protected readonly workspaceService: WorkspaceService;

    protected readonly changeEmitter = new Emitter<void>();
    readonly onDidChange = this.changeEmitter.event;

    async list(): Promise<KodehavnWorkspace[]> {
        const directory = await this.directory();
        if (!await this.files.exists(directory)) {
            return [];
        }
        const { children = [] } = await this.files.resolve(directory, { resolveMetadata: true });
        const open = this.workspaceService.workspace?.resource.toString();
        const entries = children
            .filter(child => child.isFile && child.name.endsWith(EXTENSION))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        return Promise.all(entries.map(async child => ({
            name: child.resource.path.name,
            uri: child.resource,
            folders: await this.readFolders(child.resource),
            isOpen: child.resource.toString() === open
        })));
    }

    /** Creates the workspace file. Without folders, an empty project folder is created in the home directory. */
    async create(name: string, folders: URI[]): Promise<URI> {
        const target = await this.fileFor(name);
        const roots = folders.length ? folders : [await this.createProjectFolder(name)];
        const content = { folders: roots.map(root => ({ path: root.toString() })), settings: {} };
        await this.files.create(target, JSON.stringify(content, undefined, 2), { overwrite: false });
        this.changeEmitter.fire();
        return target;
    }

    async rename(workspace: KodehavnWorkspace, name: string): Promise<void> {
        const target = await this.fileFor(name);
        await this.files.move(workspace.uri, target, { overwrite: false });
        this.moveSavedLayout(workspace.uri.toString(), target.toString());
        this.changeEmitter.fire();
    }

    /** Removes the workspace only. The project folders are never touched. */
    async remove(workspace: KodehavnWorkspace): Promise<void> {
        await this.files.delete(workspace.uri);
        await this.workspaceService.removeRecentWorkspace(workspace.uri.toString());
        this.changeEmitter.fire();
    }

    open(workspace: URI): void {
        this.workspaceService.open(workspace, { preserveWindow: true });
    }

    /** Returns an error message, or an empty string if the name can be used. */
    async validateName(name: string, current?: string): Promise<string> {
        const trimmed = name.trim();
        if (!trimmed) {
            return 'Enter a name.';
        }
        if (trimmed.length > 60) {
            return 'Use 60 characters or fewer.';
        }
        // These characters and names are not allowed in file names on Windows.
        if (/[\\/:*?"<>|\u0000-\u001f]/.test(trimmed) || /^\.|\.$/.test(trimmed) || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(trimmed)) {
            return 'This name contains characters that are not allowed. Try letters, numbers, spaces or hyphens.';
        }
        const existing = await this.list();
        if (existing.some(w => w.name.toLowerCase() === trimmed.toLowerCase() && w.name !== current)) {
            return `A workspace named "${trimmed}" already exists.`;
        }
        return '';
    }

    protected async directory(): Promise<URI> {
        return new URI(await this.env.getConfigDirUri()).resolve('kodehavn-workspaces');
    }

    protected async fileFor(name: string): Promise<URI> {
        return (await this.directory()).resolve(name.trim() + EXTENSION);
    }

    protected async createProjectFolder(name: string): Promise<URI> {
        const base = new URI(await this.env.getHomeDirUri()).resolve('Kodehavn').resolve(name.trim());
        if (!await this.files.exists(base)) {
            await this.files.createFolder(base);
        }
        return base;
    }

    protected async readFolders(file: URI): Promise<string[]> {
        try {
            const { value } = await this.files.read(file);
            const folders: { path: string, name?: string }[] = JSON.parse(value).folders ?? [];
            return folders.map(folder => folder.name ?? decodeURIComponent(folder.path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? folder.path));
        } catch {
            return [];
        }
    }

    /** Theia stores open editors under the path of the workspace file, so they have to move with it. */
    protected moveSavedLayout(from: string, to: string): void {
        for (const key of Object.keys(window.localStorage)) {
            if (key.includes(from)) {
                window.localStorage.setItem(key.replace(from, to), window.localStorage.getItem(key)!);
                window.localStorage.removeItem(key);
            }
        }
    }
}
