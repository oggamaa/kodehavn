// SPDX-License-Identifier: Apache-2.0
import { CommonMenus, FrontendApplicationContribution } from '@theia/core/lib/browser';
import { FrontendApplicationStateService } from '@theia/core/lib/browser/frontend-application-state';
import { Command, CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { PreferenceScope, PreferenceService } from '@theia/core/lib/common/preferences';
import { inject, injectable } from '@theia/core/shared/inversify';
import * as React from '@theia/core/shared/react';
import { createRoot } from '@theia/core/shared/react-dom/client';
import { ONBOARDING_DONE } from './onboarding-preferences.js';
import { onboardingSteps } from './onboarding-steps.js';
import { OnboardingTour } from './onboarding-tour.js';

export const START_TOUR: Command = { id: 'kodehavn.onboarding.start', category: 'Kodehavn', label: 'Take the Tour' };

@injectable()
export class OnboardingContribution implements CommandContribution, MenuContribution, FrontendApplicationContribution {

    @inject(CommandRegistry) protected readonly commands: CommandRegistry;
    @inject(PreferenceService) protected readonly preferences: PreferenceService;
    @inject(FrontendApplicationStateService) protected readonly appState: FrontendApplicationStateService;

    protected running = false;

    registerCommands(commands: CommandRegistry): void {
        commands.registerCommand(START_TOUR, { execute: () => this.start() });
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(CommonMenus.HELP, { commandId: START_TOUR.id, order: 'a00' });
    }

    onStart(): void {
        this.appState.reachedState('ready').then(async () => {
            await this.preferences.ready;
            if (!this.preferences.get(ONBOARDING_DONE, false)) {
                this.start();
            }
        });
    }

    protected start(): void {
        if (this.running) {
            return;
        }
        this.running = true;
        const host = document.createElement('div');
        document.body.appendChild(host);
        const root = createRoot(host);
        const close = async (command?: string): Promise<void> => {
            root.unmount();
            host.remove();
            this.running = false;
            await this.preferences.set(ONBOARDING_DONE, true, PreferenceScope.User);
            if (command) {
                await this.commands.executeCommand(command);
            }
        };
        root.render(<OnboardingTour steps={onboardingSteps} onClose={close} />);
    }
}
