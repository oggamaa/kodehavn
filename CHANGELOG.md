# Changelog

## 0.5.0

- The server version now requires signing in. Pages, files, the terminal and the live connection are only available to signed-in users.
- On first start, the server prints a one-time setup link to create the admin account. There are no default passwords.
- Admins add, remove and promote users, and set new passwords. Removed users are signed out immediately.
- Everyone can change their password from the account menu in the status bar. Changing it signs out all other devices.
- After 5 failed sign-ins, the account is locked for 15 minutes on that address. Passwords are stored as scrypt hashes.
- Two-factor sign-in with an authenticator app, turned on from the account menu. Ten single-use recovery codes cover a lost phone, and admins can turn it off for a user who lost both.
- The server version runs in Docker: `ghcr.io/oggamaa/kodehavn`, with a `compose.yaml` to start from.
- One-line server installation for Debian and Ubuntu (x64 and arm64): installs Node.js, a system user and a service, and with a domain also HTTPS through Caddy. Running it again updates Kodehavn, `--uninstall` removes it.
- In the server version, open files and the layout are saved on the server for each user, so you continue where you left off on any device.

## 0.4.0

- **Connect an AI** sets up OpenAI, Claude, Gemini or Ollama in one dialog: paste a key or enter your Ollama address, check the connection, pick a model, and start chatting.
- Kodehavn recommends a model, uses it everywhere in the chat and picks the Coder agent as the default, so you can write without naming an agent first.
- Clear messages when a key is rejected, an account has no credit left or Ollama cannot be reached.
- Checking for updates no longer reports an error when no release has been published yet.

## 0.3.1

- First public release, with downloads for Windows, macOS and Linux.
- Messages now highlight only the recommended button, so "Restart Now" stands out from "Later".

## 0.3.0

- Automatic updates: Kodehavn checks GitHub for new versions, downloads them in the background and installs them at the next restart.
- **Help > Check for Updates** checks at any time. The setting `kodehavn.updates.mode` switches between automatic, ask and off.
- On macOS and with the `.deb` package, Kodehavn tells you about new versions and links to the download.

## 0.2.0

- Named workspaces with one or more project folders. Create, open, rename and remove them on the start page, or switch from the status bar.
- A short tour on first start, also available under **Help > Take the Tour**.
- Kodehavn Glass, a new theme in harbour blue and orange.
- The interface is now entirely in English.

## 0.1.0

- First version: code editor with AI chat, Git, terminal and extensions, for the desktop and for your own server.
