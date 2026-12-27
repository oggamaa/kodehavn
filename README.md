<p align="center"><img src="docs/images/banner.png" alt="Kodehavn: the open-source code editor with AI, on your desktop and your own server" width="100%"></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-0F2A3D" alt="License: Apache 2.0"></a>
  <img src="https://img.shields.io/badge/status-early%20development-FF7A45" alt="Status: early development">
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-0F2A3D" alt="Platforms: Windows, macOS, Linux">
</p>

Kodehavn is Danish for "code harbour": one place to write code, work with an AI and, soon, ship the result to your own servers. Use it as a desktop app, or run it on your server and open it in the browser.

<p align="center"><img src="docs/images/screenshot.png" alt="Kodehavn with a project, an open file and the AI chat" width="100%"></p>

> [!WARNING]
> Kodehavn is in early development and not ready for production use.

## Download

Get the latest version from [Releases](https://github.com/oggamaa/kodehavn/releases/latest):

| System | File | Updates |
|---|---|---|
| Windows | `Kodehavn-Setup-….exe` | Automatic |
| Linux | `.AppImage` | Automatic |
| Linux (Debian, Ubuntu) | `.deb` | Kodehavn tells you, you install the new file |
| macOS (Apple silicon) | `.dmg` | Kodehavn tells you, you install the new file |

The files are not signed yet, so Windows and macOS show a warning when you open them for the first time.

## Features

**Included today**

- **Workspaces:** give them a name, add one or more project folders, and find your files open where you left them
- **AI chat:** connect Claude, OpenAI, Gemini or a local Ollama model in one step, then chat and code with it
- **Coding tools:** Git, terminal, search and debugging
- **Extensions:** install VS Code extensions from [Open VSX](https://open-vsx.org)
- **Updates:** new versions download in the background and install when you restart
- **Tour:** a short introduction on first start, also in the Help menu
- **Kodehavn Glass:** a theme of its own in harbour blue and orange

<p align="center"><img src="docs/images/start-page.png" alt="Start page with workspaces and quick actions" width="100%"></p>

**Planned**

- [ ] Watch the AI edit your code live, then keep or undo each change
- [ ] GitHub buttons for branches, pushes and pull requests
- [ ] SSH and SFTP, with an encrypted vault that the AI cannot read
- [ ] AI deployment with approval, automatic backup and rollback
- [ ] Runbooks, staging and DNS setup
- [x] Server version with sign-in and user accounts
- [x] Two-factor sign-in and Docker image
- [ ] Teams, roles and cost limits per workspace
- [ ] Phone and tablet access

## Build from source

You need Node.js 24, Yarn 1, Python 3 and a C++ compiler. On Debian or Ubuntu, also install `libxkbfile-dev` and `libsecret-1-dev`.

```bash
git clone https://github.com/oggamaa/kodehavn.git
cd kodehavn
yarn
yarn build:extensions
yarn download:plugins
```

| Version | Build | Start |
|---|---|---|
| Desktop | `yarn electron build` | `yarn electron start` |
| Server | `yarn browser build` | `yarn browser start`, then open http://127.0.0.1:3000 |

## Run the server version

The server version lets you open your workspaces from any browser, and continue where you left off on any device.

### Install script

On a Debian 12+ or Ubuntu 24.04+ server (x64 or arm64), run:

```bash
curl -fsSL https://raw.githubusercontent.com/oggamaa/kodehavn/main/install.sh -o install.sh
sudo bash install.sh --domain code.example.com
```

The domain must point to the server. Kodehavn then gets HTTPS with a free certificate through Caddy. Without `--domain`, it runs on `http://<server-ip>:3000`, which is fine for a first test but not encrypted.

At the end, the script prints a one-time link to create the admin account. Run the script again to update Kodehavn. `sudo bash install.sh --help` lists all options.

### Docker

```bash
docker run -d --name kodehavn -p 127.0.0.1:3000:3000 \
  -v kodehavn-home:/home/kodehavn -v ./projects:/workspace \
  ghcr.io/oggamaa/kodehavn:latest
docker logs kodehavn
```

Or copy [compose.yaml](compose.yaml) and run `docker compose up -d`.

The log shows the one-time link for the admin account. Admins add more users, and everyone can turn on two-factor sign-in, from the account menu in the status bar.

With Docker or your own setup, put Kodehavn behind a web server with HTTPS, for example [Caddy](https://caddyserver.com):

```
code.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

| Variable | Purpose |
|---|---|
| `KODEHAVN_PUBLIC_URL` | Address used in the setup link, such as `https://code.example.com` |
| `KODEHAVN_DATA_DIR` | Where accounts and sessions are stored. Default: `~/.kodehavn/server` |

Without Docker, build from source as shown above and run `yarn browser start`.

> [!CAUTION]
> Every account can use the terminal and all files on the server, with the rights of the user that runs Kodehavn. Only give accounts to people you trust, and never run Kodehavn as root.

## Project layout

| Folder | Content |
|---|---|
| `extensions/product` | Kodehavn's own code, shared by both versions |
| `applications/electron` | Desktop version |
| `applications/browser` | Server version |
| `extensions/server` | Sign-in and accounts, only in the server version |

## Releasing a version

1. Raise `version` in every `package.json`, and the `kodehavn-product-ext` version in both applications.
2. Describe the changes in [CHANGELOG.md](CHANGELOG.md). That text becomes the release notes.
3. Commit to `main`, open **Actions > Build > Run workflow**, tick **Publish this version as a release** and run it.

GitHub Actions builds and tests the app, then publishes the release.

## Contributing

Bug reports and ideas are welcome in the [issues](https://github.com/oggamaa/kodehavn/issues). For larger changes, open an issue first so we can agree on the approach.

## License

Kodehavn is licensed under [Apache 2.0](LICENSE). It is built on [Eclipse Theia](https://theia-ide.org); see [NOTICE](NOTICE) for third-party licenses.
