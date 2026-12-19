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
        const data = this.themeRegistry.register(kodehavnTheme, undefined, KODEHAVN_THEME_ID, 'vs-dark');
        this.themeService.register(stateToTheme({ id: KODEHAVN_THEME_ID, label: kodehavnTheme.name, uiTheme: 'vs-dark', data }));
        this.updateGlass();
        this.themeService.onDidColorThemeChange(() => this.updateGlass());
    }

    protected updateGlass(): void {
        document.body.classList.toggle('kh-glass', this.themeService.getCurrentTheme().id === KODEHAVN_THEME_ID);
    }
}
