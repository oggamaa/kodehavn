const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"> <rect x="16" y="16" width="480" height="480" rx="104" fill="#0F2A3D"/> <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="34"> <path d="M166 152 L90 236 L166 320" stroke="#F4EFE6"/> <path d="M346 152 L422 236 L346 320" stroke="#F4EFE6"/> <circle cx="256" cy="132" r="28" stroke="#FF7A45"/> <path d="M256 160 V400 M214 212 H298" stroke="#FF7A45"/> <path d="M150 340 C160 384 206 404 256 404 C306 404 352 384 362 340" stroke="#FF7A45"/> </g></svg>';

export type PageKind = 'login' | 'setup';

export function renderPage(kind: PageKind, nonce: string, options: { insecure: boolean, setupToken?: string }): string {
    const setup = kind === 'setup';
    const title = setup ? 'Create the admin account' : 'Sign in';
    const intro = setup
        ? 'This account manages Kodehavn on this server. Choose a password of at least 10 characters that you do not use anywhere else.'
        : 'Sign in to open your workspaces.';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${title} · Kodehavn</title>
<style nonce="${nonce}">
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:grid;place-items:center;padding:24px;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#dce6ea;
background:radial-gradient(60vw 55vh at 100% 100%,rgba(255,122,69,.34),transparent 70%),radial-gradient(55vw 60vh at 0% 0%,rgba(66,160,176,.42),transparent 70%),radial-gradient(45vw 45vh at 62% 0%,rgba(45,92,140,.4),transparent 72%),#0c2231}
main{width:min(400px,100%);padding:32px;border-radius:18px;background:rgba(18,48,63,.72);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(22px) saturate(1.3);box-shadow:0 20px 60px rgba(2,10,16,.5)}
.logo{width:56px;height:56px;margin-bottom:20px}
h1{margin:0 0 6px;font-size:22px;font-weight:600;color:#f4efe6}
p{margin:0 0 20px;color:#9db4c0}
label{display:block;margin:0 0 6px;font-weight:600}
input{width:100%;margin:0 0 16px;padding:10px 12px;font:inherit;color:#e9f0f2;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.18);border-radius:10px}
input:focus{outline:2px solid rgba(255,122,69,.8);outline-offset:1px;border-color:transparent}
button{width:100%;margin-top:4px;padding:11px;font:inherit;font-weight:600;color:#1a0d06;background:#e8632f;border:0;border-radius:10px;cursor:pointer}
button:hover{background:#ff7a45}
button:focus-visible{outline:2px solid #f4efe6;outline-offset:2px}
button:disabled{opacity:.6;cursor:default}
.error{display:none;margin:0 0 16px;padding:10px 12px;border-radius:10px;color:#ffd7d7;background:rgba(255,95,95,.14);border:1px solid rgba(255,120,120,.35)}
.warning{margin:0 0 20px;padding:10px 12px;border-radius:10px;color:#ffe3b0;background:rgba(242,197,114,.12);border:1px solid rgba(242,197,114,.35);font-size:13px}
.hint{margin:-10px 0 16px;font-size:12px}
</style>
</head>
<body>
<main>
<div class="logo">${ICON}</div>
<h1>${title}</h1>
<p>${intro}</p>
${options.insecure ? '<div class="warning" role="note">This connection is not encrypted. Anyone on the network can read the password. Put Kodehavn behind HTTPS before you use it over the internet.</div>' : ''}
<form id="form" method="post" action="/login" novalidate>
<div class="error" id="error" role="alert"></div>
<label for="username">Username</label>
<input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="32" autofocus>
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required maxlength="200">
${setup ? '<p class="hint">At least 10 characters.</p><label for="confirm">Repeat password</label><input id="confirm" type="password" autocomplete="new-password" required maxlength="200">' : ''}
<button id="submit" type="submit">${setup ? 'Create Account and Sign In' : 'Sign In'}</button>
</form>
</main>
<script nonce="${nonce}">
const form = document.getElementById('form');
const error = document.getElementById('error');
const submit = document.getElementById('submit');
const show = message => { error.textContent = message; error.style.display = 'block'; };
form.addEventListener('submit', async event => {
    event.preventDefault();
    error.style.display = 'none';
    const body = { username: form.username.value, password: form.password.value };
    ${setup ? `if (form.password.value !== document.getElementById('confirm').value) { show('The passwords do not match.'); return; }
    body.token = ${JSON.stringify(options.setupToken ?? '')};` : ''}
    submit.disabled = true;
    try {
        const response = await fetch('/kodehavn/auth/${setup ? 'setup' : 'login'}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            show(result.error || 'Something went wrong. Try again.');
            submit.disabled = false;
            return;
        }
        const next = new URLSearchParams(location.search).get('next') || '/';
        location.replace(next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\\\') ? next : '/');
    } catch {
        show('Could not reach the server. Check your connection and try again.');
        submit.disabled = false;
    }
});
</script>
</body>
</html>`;
}
