// Startet die gepackte PC-App und prüft, ob die Startseite erscheint.
// Aufruf: node scripts/smoke-test.mjs <Pfad zur App>
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 9333;
const config = mkdtempSync(join(tmpdir(), 'kodehavn-test-'));
const args = [`--remote-debugging-port=${port}`];
if (process.platform === 'linux') {
    args.push('--no-sandbox');
}
const app = spawn(process.argv[2], args, { env: { ...process.env, THEIA_CONFIG_DIR: config }, stdio: 'ignore' });
app.on('error', error => finish(1, `App startet nicht: ${error.message}`));
app.on('exit', code => finish(1, `App wurde vorzeitig beendet (Code ${code})`));

let done = false;
function finish(code, message) {
    if (done) {
        return;
    }
    done = true;
    console.log(message);
    app.kill();
    setTimeout(() => process.exit(code), 1000);
}

async function welcomeVisible() {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    for (const page of pages.filter(p => p.type === 'page')) {
        const found = await new Promise((resolve, reject) => {
            const socket = new WebSocket(page.webSocketDebuggerUrl);
            socket.onerror = reject;
            socket.onopen = () => socket.send(JSON.stringify({
                id: 1, method: 'Runtime.evaluate', params: { expression: '!!document.querySelector(".kh-welcome .kh-action")' }
            }));
            socket.onmessage = event => {
                socket.close();
                resolve(JSON.parse(event.data).result?.result?.value === true);
            };
        });
        if (found) {
            return true;
        }
    }
    return false;
}

const deadline = Date.now() + 120_000;
while (!done && Date.now() < deadline) {
    if (await welcomeVisible().catch(() => false)) {
        finish(0, 'OK: Startseite ist da.');
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
}
finish(1, 'Fehler: Startseite ist nach 120 Sekunden nicht erschienen.');
