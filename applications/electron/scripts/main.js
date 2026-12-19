// Starts the desktop version. Based on the Eclipse Theia IDE (MIT license).
const path = require('path');
const os = require('os');
const { copyBundledPlugins } = require('./appimage-helpers');

const packaged = __dirname.includes('.asar');
const bundled = packaged
    ? path.join(process.resourcesPath, 'app', 'plugins')
    : path.resolve(__dirname, '../../../plugins');

let plugins = bundled;
if (process.env.APPIMAGE) {
    // An AppImage is read-only, so the plugins are copied to the user directory.
    const target = path.join(process.env.THEIA_CONFIG_DIR || path.join(os.homedir(), '.kodehavn'), 'builtInPlugins');
    const { version } = require('../package.json');
    if (copyBundledPlugins(bundled, target, version)) {
        plugins = target;
    }
}
process.env.THEIA_DEFAULT_PLUGINS = `local-dir:${plugins}`;

import('../lib/backend/electron-main.js').catch(error => {
    console.error('Kodehavn could not start.', error);
    process.exit(1);
});
