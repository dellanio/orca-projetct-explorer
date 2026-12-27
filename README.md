<div align="center">

<img src="assets/icon.svg" alt="Project Explorer" width="112" />

# Project Explorer

**See which conversations need your attention across all your Orca projects.**

[![Orca 1.4.309+](https://img.shields.io/badge/Orca-1.4.309%2B-4475BA.svg?style=flat)](plugin/orca-plugin.json) [![Plugin 0.1.0](https://img.shields.io/badge/Plugin-0.1.0-087E83.svg?style=flat)](plugin/orca-plugin.json) [![UI PT_BR](https://img.shields.io/badge/UI-PT_BR-535BAD.svg?style=flat)](plugin/orca-plugin.json) [![License MIT](https://img.shields.io/badge/License-MIT-218553.svg?style=flat)](LICENSE)

*An extra panel on the right that keeps Orca’s original sidebar intact.*

[Português do Brasil](README.pt-BR.md) · [Offline demo](preview/project-explorer.html)

</div>

---

## 📸 A tree that follows the project

These screenshots show the [interactive demo](preview/project-explorer.html) with entirely fictional data. Download the HTML and open it in a browser to try it without installing anything. The demo and plugin share the tree logic. Orca renders the plugin’s native controls.

<table>
<tr><th>One workspace · three sessions</th><th>Multiple workspaces · matching session names</th></tr>
<tr><td valign="top"><img width="380" src="preview/arvore.png" alt="Three conversations directly under the project" /></td><td valign="top"><img width="380" src="preview/workspaces.png" alt="Separate workspaces including an empty one" /></td></tr>
</table>

[View pending conversations](preview/pendencias.png) · [View at 320 px](preview/estreito.png)

## 🔎 How it works

| Workspaces in a project | What the tree shows |
| --- | --- |
| None | The project stays visible with its empty state. |
| One | Its sessions appear directly under the project. |
| Two or more | Each workspace has its own collapsible branch, including empty workspaces. |

The tree counts workspaces **before filtering**. Try searching for `cenario revisao` in the demo. Only the matching conversation under **Cenário** is shown, and its workspace stays visible. Clear the search to recover the original expansion. Matching titles in different workspaces keep separate destinations.

- **Projetos** groups projects by name and path. Select a project in the native tree to mark it as a favorite or correct its category. The plugin remembers these choices and expanded branches.
- **Atividade** puts waiting turns first and sorts by recency within each state. **Precisa de você** includes blocked and waiting agents. **Trabalhando** means active work. **Finalizados** means the last turn ended. Project completion is tracked separately by you.
- Pending counts remain visible on collapsed branches. Combine a state with **Favoritos**. **Problemas** appears for confirmed failures reported by events. Missing data gets a warning.
- Select a session to focus an existing terminal. For a chat without a terminal, the plugin opens the workspace and you choose the chat. It never launches or resumes sessions.

## Installation

Use Orca 1.4.309 or newer. The panel language is Brazilian Portuguese. The distributable folder is [plugin/](plugin/), with its own [manifest](plugin/orca-plugin.json). Orca loads the TypeScript directly. Run these commands from an Orca PowerShell terminal with Git and the session CLI available.

```powershell
git clone https://github.com/dellanio/orca-projetct-explorer.git
Set-Location orca-projetct-explorer
& $env:ORCA_CLI_COMMAND plugin inspect ./plugin --json
& $env:ORCA_CLI_COMMAND plugin dev load ./plugin --json
```

Review the exact permissions below. If you consent, run the approval command that your Orca CLI returns for this folder and version. Replace `PLUGIN_KEY` below with the key that Orca reports. You can also open **Project Explorer** from the right sidebar.

```powershell
& $env:ORCA_CLI_COMMAND plugin list --json
& $env:ORCA_CLI_COMMAND plugin open "PLUGIN_KEY" --panel project-explorer --json
```

Development mode reloads edits to the approved folder automatically. Use a trusted checkout. To remove it, run `& $env:ORCA_CLI_COMMAND plugin dev unload ./plugin --json` from the repository root.

## 🔒 Permissions and privacy

| Access | Purpose |
| --- | --- |
| `trusted-worker` | Executes the [worker](plugin/src/worker.ts) as a Node process with the operating system access of your account. |
| `workspace:read` | Lists projects, workspaces, paths and workspace status. |
| `agent:read` | Reads per-workspace agent status, titles, identifiers and changes. |
| `workspace:write` | Required for opening workspaces and focusing terminals. Orca also grants broader actions such as renaming workspaces or hiding projects. This worker calls only the two navigation methods. |

The plugin has no telemetry or external requests. It processes names, paths, session titles and status in memory. Orca persists view preferences, including IDs. Titles can contain private text. Review captures before sharing. The plugin requests neither transcripts nor terminal contents. See [Security](SECURITY.md).

## Limitations

Search covers the current host catalog, including collapsed items. Sessions absent from that catalog are outside the search. Some hosts supply partial status, and events may cover only terminal agents. Use refresh to resync. A generic remote connection does not establish a cloud or VPS label. Failure indicators are transient.

## Build

Orca loads the plugin source directly. To generate the offline demo, run `npm ci --ignore-scripts` and `npm run build:preview`. The output is [preview/project-explorer.html](preview/project-explorer.html).

## Tests

For development, use Node.js 24, npm, Chrome and the Orca CLI. No environment file is required.

```powershell
npm ci --ignore-scripts
npm test
```

`npm run test:ci` checks the shared TypeScript model, exercises the offline interface in Chrome and verifies documentation links. The full suite adds generated Orca types, manifest validation, permission checks, worker and panel tests and rendered scenarios on a simulated host. `npm run build:preview` rebuilds the standalone HTML from fictional fixtures. See [Contributing](CONTRIBUTING.md).

## 📄 License

[MIT](LICENSE)
