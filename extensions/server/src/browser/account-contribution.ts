import { FrontendApplicationContribution, QuickInputService, StatusBar, StatusBarAlignment } from '@theia/core/lib/browser';
import { ConnectionStatus, ConnectionStatusService } from '@theia/core/lib/browser/connection-status-service';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { inject, injectable } from '@theia/core/shared/inversify';
import { PublicUser } from '../common/auth-protocol.js';
import { authClient } from './auth-client.js';
import { ChangePasswordDialog } from './change-password-dialog.js';
import { ManageUsersDialog } from './manage-users-dialog.js';

const category = 'Kodehavn';
export const ACCOUNT: Command = { id: 'kodehavn.account.menu', category, label: 'Account…' };
export const SIGN_OUT: Command = { id: 'kodehavn.account.signOut', category, label: 'Sign Out' };
export const CHANGE_PASSWORD: Command = { id: 'kodehavn.account.password', category, label: 'Change Password…' };
export const MANAGE_USERS: Command = { id: 'kodehavn.account.users', category, label: 'Manage Users…' };

@injectable()
export class AccountContribution implements FrontendApplicationContribution, CommandContribution {

    @inject(StatusBar) protected readonly statusBar: StatusBar;
    @inject(QuickInputService) protected readonly quickInput: QuickInputService;
    @inject(MessageService) protected readonly messages: MessageService;
    @inject(ConnectionStatusService) protected readonly connection: ConnectionStatusService;
    @inject(CommandRegistry) protected readonly commands: CommandRegistry;

    protected user: PublicUser | undefined;

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(ACCOUNT, { execute: () => this.openMenu() });
        commands.registerCommand(SIGN_OUT, { execute: () => this.signOut() });
        commands.registerCommand(CHANGE_PASSWORD, { execute: () => this.changePassword() });
        commands.registerCommand(MANAGE_USERS, { execute: () => this.manageUsers(), isEnabled: () => this.user?.role === 'admin', isVisible: () => this.user?.role === 'admin' });
    }

    onStart(): void {
        this.refresh();
        this.connection.onStatusChange(status => {
            if (status === ConnectionStatus.OFFLINE) {
                this.checkStillSignedIn();
            }
        });
    }

    protected async refresh(): Promise<void> {
        try {
            this.user = await authClient.me();
        } catch {
            return;
        }
        this.statusBar.setElement('kodehavn-account', {
            text: `$(account) ${this.user.username}`,
            tooltip: this.user.role === 'admin' ? 'Signed in as admin' : 'Signed in',
            alignment: StatusBarAlignment.RIGHT,
            priority: 9_000,
            command: ACCOUNT.id
        });
    }

    protected async checkStillSignedIn(): Promise<void> {
        try {
            await authClient.me();
        } catch (error) {
            if ((error as { status?: number }).status === 401) {
                window.location.assign('/login');
            }
        }
    }

    protected async openMenu(): Promise<void> {
        const items = [
            { label: 'Change Password…', run: () => this.changePassword() },
            ...(this.user?.role === 'admin' ? [{ label: 'Manage Users…', run: () => this.manageUsers() }] : []),
            { label: 'Sign Out', run: () => this.signOut() }
        ];
        const picked = await this.quickInput.showQuickPick(items, { placeholder: `Signed in as ${this.user?.username ?? ''}` });
        await picked?.run();
    }

    protected async changePassword(): Promise<void> {
        if (await new ChangePasswordDialog().open()) {
            this.messages.info('Your password was changed. Other devices were signed out.');
        }
    }

    protected async manageUsers(): Promise<void> {
        if (this.user?.role === 'admin') {
            await new ManageUsersDialog(this.user).open();
        }
    }

    protected async signOut(): Promise<void> {
        try {
            await authClient.logout();
        } finally {
            window.location.assign('/login');
        }
    }
}
