const fs = require('fs');
const path = require('path');

function readPluginCopyMetadata(metadataPath) {
    if (!fs.existsSync(metadataPath)) {
        return undefined;
    }
    try {
        return JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    } catch (err) {
        console.warn('Could not read built-in plugin copy metadata file:', err.message);
        return undefined;
    }
}

function writePluginCopyMetadata(metadataPath, version) {
    const metadata = {
        version: version,
        copiedAt: new Date().toISOString()
    };
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, undefined, 2));
}

function copyBundledPlugins(bundledPluginsDir, userPluginsDir, currentVersion) {
    const metadataFile = path.join(userPluginsDir, '.builtInPlugins-metadata');

    if (!fs.existsSync(userPluginsDir)) {
        fs.mkdirSync(userPluginsDir, { recursive: true });
    }

    const metadata = readPluginCopyMetadata(metadataFile);
    let shouldCopy = false;

    if (!metadata) {
        shouldCopy = true;
    } else if (metadata.version !== currentVersion) {
        console.log(`Kodehavn updated from ${metadata.version} to ${currentVersion}. Updating built-in plugins...`);
        shouldCopy = true;
    }

    if (!shouldCopy) {
        console.log('Built-in plugins were already copied.');
        return true;
    }

    console.log(`Copying bundled plugins from AppImage to ${userPluginsDir}...`);
    try {
        fs.rmSync(userPluginsDir, { recursive: true, force: true });
        fs.mkdirSync(userPluginsDir, { recursive: true });

        const pluginEntries = fs.readdirSync(bundledPluginsDir, { withFileTypes: true });
        for (const entry of pluginEntries) {
            const srcPath = path.join(bundledPluginsDir, entry.name);
            const destPath = path.join(userPluginsDir, entry.name);
            fs.cpSync(srcPath, destPath, { recursive: true });
        }
        writePluginCopyMetadata(metadataFile, currentVersion);
        console.log(`Bundled plugins copied successfully to ${userPluginsDir}.`);
    } catch (err) {
        console.error('Failed to copy bundled plugins:', err.message);
        return false;
    }
    return true;
}

module.exports = {
    copyBundledPlugins,
};
