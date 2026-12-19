<p align="center"><img src="docs/images/banner.png" alt="Kodehavn: der Open-Source-Code-Editor mit KI, für den PC und den eigenen Server" width="100%"></p>

<p align="center"><a href="README.md">English</a> · <b>Deutsch</b></p>

Kodehavn ist Dänisch für „Code-Hafen“: ein Ort, an dem du programmierst, mit einer KI arbeitest und das Ergebnis bald auch auf deine eigenen Server bringst. Es läuft als Programm auf dem PC oder auf deinem Server im Browser.

<p align="center"><img src="docs/images/screenshot.png" alt="Kodehavn mit Projekt, offener Datei und KI-Chat" width="100%"></p>

> [!WARNING]
> Kodehavn ist bei Version 0.3.0 und noch nicht für den produktiven Einsatz gedacht.

## Funktionen

**Schon drin**

- Benannte Workspaces mit einem oder mehreren Projektordnern; offene Dateien sind beim nächsten Mal wieder da
- Automatische Updates über GitHub-Releases
- Kurze Tour beim ersten Start
- Kodehavn Glass, ein modernes eigenes Design
- KI-Chat für Claude, OpenAI, Gemini und lokale Modelle über Ollama
- Git, Terminal, Suche und Debugging
- Unterstützung für VS-Code-Erweiterungen aus [Open VSX](https://open-vsx.org)

**Geplant**

- [ ] GitHub-Buttons für Branches, Push und Pull Requests
- [ ] SSH und SFTP mit verschlüsseltem Tresor, in den die KI nie hineinsieht
- [ ] KI-Deployment mit Freigabe, automatischem Backup und Rollback
- [ ] Runbooks, Staging und DNS-Einrichtung
- [ ] Server-Version mit Login und Zwei-Faktor-Anmeldung
- [ ] Teams, Rollen und Kostenlimits pro Workspace
- [ ] Zugriff per Handy und Tablet

## Selbst bauen

Du brauchst Node.js 24, Yarn 1, Python 3 und einen C++-Compiler. Unter Debian und Ubuntu zusätzlich `libxkbfile-dev` und `libsecret-1-dev`.

```bash
git clone https://github.com/oggamaa/kodehavn.git
cd kodehavn
yarn
yarn build:extensions
yarn download:plugins
```

| Version | Bauen | Starten |
|---|---|---|
| PC | `yarn electron build` | `yarn electron start` |
| Server | `yarn browser build` | `yarn browser start`, dann http://127.0.0.1:3000 öffnen |

> [!CAUTION]
> Die Server-Version hat noch keinen Login. Wer sie erreicht, hat ein Terminal auf dem Rechner. Betreibe sie nur auf `127.0.0.1`.

## Version veröffentlichen

`version` in allen vier `package.json` erhöhen, committen und einen passenden Tag wie `v0.3.0` pushen. GitHub Actions baut und testet die App und veröffentlicht das Release. Installierte Versionen finden es und aktualisieren sich beim nächsten Neustart.

## Lizenz

Kodehavn steht unter [Apache 2.0](LICENSE) und baut auf [Eclipse Theia](https://theia-ide.org) auf. Lizenzen Dritter stehen in [NOTICE](NOTICE).
