# Kodehavn

Code-Editor mit KI-Chat, Workspaces, Git und (bald) sicherem Deployment.
Läuft als Programm auf dem PC und als Web-Version auf dem eigenen Server.

**Stand: 0.1.0, Fundament. Noch nicht für den produktiven Einsatz.**

## Aufbau

| Ordner | Inhalt |
|---|---|
| `extensions/product` | Eigener Kodehavn-Code, gemeinsam für beide Versionen |
| `applications/electron` | PC-Version (Windows, macOS, Linux) |
| `applications/browser` | Server-Version |

## Entwickeln

Benötigt Node.js 24, Yarn 1, Python 3 und einen C++-Compiler.

```bash
yarn
yarn build:extensions
yarn download:plugins

yarn electron build && yarn electron start   # PC-Version
yarn browser build && yarn browser start     # Server-Version: http://127.0.0.1:3000
```

> **Achtung:** Die Server-Version hat noch keinen Login. Wer sie erreicht, hat ein
> Terminal auf dem Rechner. Bis zur Login-Etappe nur auf `127.0.0.1` betreiben.

## Installationsdateien bauen

Auf GitHub unter **Actions → Kodehavn bauen → Run workflow**. Die Dateien hängen
danach unten am Lauf.

## Lizenz

Apache 2.0, siehe `LICENSE`. Hinweise zu Eclipse Theia stehen in `NOTICE`.
