// Prüft das Auto-Update mit zwei echten Paketen: installiert die alte Version, bietet die neue
// über einen lokalen Server an, klickt auf "Restart Now" und vergleicht danach die Version.
// Aufruf: node scripts/update-test.mjs <Ordner alte Version> <Ordner neue Version> <neue Versionsnummer>
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, createReadStream, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [oldDir, newDir, newVersion] = process.argv.slice(2).map((arg, i) => i < 2 ? resolve(arg) : arg);
const windows = process.platform === 'win32';
const work = mkdtempSync(join(tmpdir(), 'kodehavn-update-'));
const debugPort = 9335;

const server = createServer((request, response) => {
    const file = join(newDir, basename(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)));
    console.log('Abruf:', basename(file));
    if (!existsSync(file)) {
        response.writeHead(404).end();
        return;
    }
    response.writeHead(200, { 'content-length': statSync(file).size });
    createReadStream(file).pipe(response);
}).listen(0, '127.0.0.1');
await new Promise(done => server.once('listening', done));
const feed = `provider: generic\nurl: http://127.0.0.1:${server.address().port}\nupdaterCacheDirName: kodehavn-update-test\n`;

const find = (dir, pattern) => join(dir, readdirSync(dir).find(name => pattern.test(name)));
const env = { ...process.env, THEIA_CONFIG_DIR: join(work, 'config') };
const args = [`--remote-debugging-port=${debugPort}`];
let executable;
let isUpdated;
if (windows) {
    const target = join(work, 'app');
    execFileSync(find(oldDir, /^Kodehavn-Setup-.*\.exe$/), ['/S', `/D=${target}`], { stdio: 'inherit', windowsVerbatimArguments: true });
    executable = join(target, 'Kodehavn.exe');
    writeFileSync(join(target, 'resources', 'app-update.yml'), feed);
    const version = () => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Item '${executable}').VersionInfo.ProductVersion`]).toString().trim();
    console.log('Installiert:', version());
    const running = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Kodehavn.exe', '/NH']).toString().includes('Kodehavn.exe');
    isUpdated = () => existsSync(executable) && version().startsWith(newVersion) && running();
} else {
    // Ohne FUSE: entpackte App starten und ihr sagen, welches AppImage sie ersetzen soll.
    const image = join(work, 'Kodehavn.AppImage');
    copyFileSync(find(oldDir, /\.AppImage$/), image);
    executable = join(oldDir, 'linux-unpacked', 'kodehavn-electron-app');
    writeFileSync(join(oldDir, 'linux-unpacked', 'resources', 'app-update.yml'), feed);
    env.APPIMAGE = image;
    args.push('--no-sandbox');
    const hash = file => existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : '';
    const expected = hash(find(newDir, /\.AppImage$/));
    isUpdated = () => readdirSync(work).some(name => name.endsWith('.AppImage') && hash(join(work, name)) === expected);
}

spawn(executable, args, { env, stdio: 'ignore', detached: true }).unref();

async function evaluate(expression) {
    const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    const page = pages.find(p => p.type === 'page');
    return new Promise((done, failed) => {
        const socket = new WebSocket(page.webSocketDebuggerUrl);
        socket.onerror = failed;
        socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression } }));
        socket.onmessage = event => {
            socket.close();
            done(JSON.parse(event.data).result?.result?.value);
        };
    });
}

async function waitFor(name, seconds, condition) {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(2000)) {
        if (await Promise.resolve().then(condition).catch(() => false)) {
            console.log('OK:', name);
            return;
        }
    }
    console.error('Fehler, Zeit abgelaufen:', name);
    console.error(await evaluate('document.body.innerText').catch(() => 'App antwortet nicht'));
    process.exit(1);
}

const button = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Restart Now')`;
await waitFor('Meldung "Restart Now" ist da', 180, () => evaluate(`!!${button} && document.body.innerText.includes('Kodehavn ${newVersion} is ready')`));
evaluate(`${button}.click()`).catch(() => undefined);
await waitFor(`Version ${newVersion} ist installiert`, 180, isUpdated);
if (windows) {
    execFileSync('taskkill', ['/F', '/T', '/IM', 'Kodehavn.exe'], { stdio: 'ignore' });
}
process.exit(0);
