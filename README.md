<p align="center"><img src="docs/images/banner.png" alt="Kodehavn: the open-source code editor with AI, on your desktop and your own server" width="100%"></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-0F2A3D" alt="License: Apache 2.0"></a>
  <img src="https://img.shields.io/badge/status-early%20development-FF7A45" alt="Status: early development">
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-0F2A3D" alt="Platforms: Windows, macOS, Linux">
</p>

<p align="center"><b>English</b> · <a href="README.de.md">Deutsch</a></p>

Kodehavn is Danish for "code harbour": one place to write code, work with an AI and, soon, ship the result to your own servers. Use it as a desktop app, or run it on your server and open it in the browser.

<p align="center"><img src="docs/images/screenshot.png" alt="Kodehavn with a project, an open file and the AI chat" width="100%"></p>

> [!WARNING]
> Kodehavn is at version 0.3.0 and not ready for production use.

## Features

**Included today**

- Named workspaces with one or more project folders; your open files are back when you return
- Automatic updates from GitHub Releases
- A short tour on first start
- Kodehavn Glass, a modern theme of its own
- AI chat for Claude, OpenAI, Gemini and local models through Ollama
- Git, terminal, search and debugging
- Support for VS Code extensions from [Open VSX](https://open-vsx.org)

**Planned**

- [ ] GitHub buttons for branches, pushes and pull requests
- [ ] SSH and SFTP, with an encrypted vault the AI never sees into
- [ ] AI deployment with approval, automatic backup and rollback
- [ ] Runbooks, staging and DNS setup
- [ ] Server version with login and two-factor authentication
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

> [!CAUTION]
> The server version has no login yet. Anyone who can reach it gets a terminal on that machine. Keep it on `127.0.0.1`.

## Project layout

| Folder | Content |
|---|---|
| `extensions/product` | Kodehavn's own code, shared by both versions |
| `applications/electron` | Desktop version |
| `applications/browser` | Server version |

## Releasing a version

Raise `version` in all four `package.json` files, commit, then push a matching tag such as `v0.3.0`. GitHub Actions builds and tests the app and publishes the release. Installed copies find it and update at the next restart.

## License

Kodehavn is licensed under [Apache 2.0](LICENSE). It is built on [Eclipse Theia](https://theia-ide.org); see [NOTICE](NOTICE) for third-party licenses.
