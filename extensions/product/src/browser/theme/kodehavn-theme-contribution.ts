// SPDX-License-Identifier: Apache-2.0
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { ThemeService } from '@theia/core/lib/browser/theming';
import { inject, injectable } from '@theia/core/shared/inversify';
import { stateToTheme } from '@theia/monaco/lib/browser/monaco-indexed-db';
import { MonacoThemeRegistry } from '@theia/monaco/lib/browser/textmate/monaco-theme-registry';
import { KODEHAVN_THEME_ID, kodehavnTheme } from './kodehavn-theme.js';

@injectable()
export class KodehavnThemeContribution implements FrontendApplicationContribution {

    @inject(ThemeService)
    protected readonly themeService: ThemeService;

    @inject(MonacoThemeRegistry)
    protected readonly themeRegistry: MonacoThemeRegistry;

    initialize(): void {
        // Registered directly instead of through MonacoThemingService: that one caches themes in
        // the browser database, so an update of Kodehavn would keep showing the old colours.
        const data = this.themeRegistry.register(kodehavnTheme, undefined, KODEHAVN_THEME_ID, 'vs-dark');
        this.themeService.register(stateToTheme({ id: KODEHAVN_THEME_ID, label: kodehavnTheme.name, uiTheme: 'vs-dark', data }));
        this.updateGlass();
        this.themeService.onDidColorThemeChange(() => this.updateGlass());
    }

    /** The glass styling only applies to our own theme, so every other theme keeps working. */
    protected updateGlass(): void {
        document.body.classList.toggle('kh-glass', this.themeService.getCurrentTheme().id === KODEHAVN_THEME_ID);
    }
}
