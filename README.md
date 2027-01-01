<div align="center">

<img src="assets/icon.svg" alt="Project Explorer" width="112" />

# Project Explorer

**Find conversations waiting for you across your Orca projects.**

[![Orca 1.4.309+](https://img.shields.io/badge/Orca-1.4.309%2B-4475BA.svg?style=flat)](plugin/orca-plugin.json) [![Plugin 0.1.0](https://img.shields.io/badge/Plugin-0.1.0-087E83.svg?style=flat)](plugin/orca-plugin.json) [![UI PT_BR](https://img.shields.io/badge/UI-PT_BR-535BAD.svg?style=flat)](plugin/orca-plugin.json) [![License MIT](https://img.shields.io/badge/License-MIT-218553.svg?style=flat)](LICENSE)

*An extra panel on the right that keeps Orca’s original sidebar intact.*

[Português do Brasil](README.pt-BR.md) · [Offline demo](preview/project-explorer.html)

</div>

---

## 📸 Explore the panel

These screenshots come from the [offline demo](preview/project-explorer.html). All projects, conversations and states are fictional. Orca draws the plugin with native controls, so spacing and colors depend on your theme.

<div align="center">
<table>
<tr><th>+ Expandir todos · Expanded tree</th><th>− Retrair todos · Pending counts</th></tr>
<tr><td align="center" valign="top"><a href="preview/expandido.png"><img src="preview/expandido.png" width="380" alt="Focus on plus with conversations grouped under their projects and workspaces" /></a></td><td align="center" valign="top"><a href="preview/retraido.png"><img src="preview/retraido.png" width="380" alt="Focus on minus with six closed categories and their pending counts" /></a></td></tr>
<tr><th>Activity · Waiting for you</th><th>320 px · Active work in light mode</th></tr>
<tr><td align="center" valign="top"><a href="preview/pendencias.png"><img src="preview/pendencias.png" width="380" alt="Five waiting conversations with project names and states" /></a></td><td align="center" valign="top"><a href="preview/estreito.png"><img src="preview/estreito.png" width="292" alt="Four conversations with the working filter selected" /></a></td></tr>
</table>

[One workspace with three conversations](preview/arvore.png) · [Matching titles in different workspaces](preview/workspaces.png)

</div>

## Work board

The panel has two sections, **Workspaces Locais** (the tree) and **Mesa de Trabalho** (the work board). Minimize either one to a header with its counts, or press ⤢ to give it the full height and ⤡ to bring both back.

The work board starts minimized and is read-only. It groups tasks by project into follow-up and backlog tabs. Pick a single project in the combobox, and combine filters to see what needs you, is in progress, blocked or done; the filter counts follow the chosen project. **Bloqueados** also includes paused tasks that do not depend on your answer. Connect it once from a terminal, with your own Git access to the queue:

```powershell
node scripts/mesa-projection.mjs --remote <queue-repository-url>
```

This saves the queue address, a private mirror and the last reading in `~/.orca-project-explorer`. From then on, the section's refresh button fetches the queue, and so does opening the board when the reading is more than five minutes old. The worker runs Git with your saved credentials, never prompts for a login and never writes to the queue. Nothing runs on a schedule. If a fetch fails, the last reading stays and the section header shows a warning; a reading older than one hour is marked too. Hover over the warning for the reason, time and queue commit.

`--mirror` and `--out` write to other paths, which the panel does not use; paths inside a repository are refused.

## 🔎 Which conversation needs a reply?

One project can have a chat waiting for you, a task still running and another turn already finished. Two workspaces can even have conversations with the same title. Project Explorer keeps each conversation alongside its project, workspace and current state.

In **Projetos**, a *frente* is a conversation or activity reported by Orca. A project with no workspace stays visible. With one workspace, conversations sit directly under the project. With two or more, each workspace gets its own branch, including empty ones. The tree counts workspaces **before filtering**, so a single match keeps its context.

## Using the panel

| Control | What happens |
| --- | --- |
| **+ Expandir todos** | Opens every category, project and workspace with children in the current results. |
| **− Retrair todos** | Closes all those branches, including nested ones. Reopening a category leaves its projects closed. Neither button opens a conversation. |
| **Search** | Finds projects, categories, workspaces and conversation titles, even inside closed branches. Accents and case are ignored. |
| **Precisa de você** · **Trabalhando** · **Finalizados** | Show waiting or blocked turns, active work, or turns that have ended. A finished turn can belong to an ongoing project. **Problemas** appears for confirmed failures reported by events. |
| **Favoritos** · **…** | Open project details to mark a favorite or change the suggested category based on name and path. Combine favorites with search and one state. |
| **Atividade** | Lists waiting turns first, then other states, newest first within each state. Tree controls are available in **Projetos**. |
| **Atualizar** | Requests a fresh catalog from Orca. |

**Read the counts.** The filter buttons count the full catalog. The summary counts matching projects and conversations even when branches are closed. A project showing **1 de 3** has one matching conversation out of three. Closed branches show pending counts.

**Keep your place.** Search and state filters open matching branches automatically. Favorites alone start from your saved tree. Changes to expansion while filtering are temporary. Choose **Limpar filtros** to return to the saved layout. Unfiltered expansion, favorites, category overrides, view and state filter persist in Orca.

**Navigate.** Tab to a control and activate it with Enter or Space. Use the arrow keys in the tree. In the regular tree, select a status to read details without switching workspaces. Select a conversation title to request focus on its existing terminal. **For a chat without a terminal, the plugin opens the workspace and you choose the chat in Orca.** It never starts or resumes sessions.

## Try it offline

Download [project-explorer.html](preview/project-explorer.html) using GitHub's **Download raw file** button and open it in a browser. The file includes its own icons, styles and sample data. It shares the filtering and grouping model with the plugin. Navigation is simulated, and the demo saves preferences in browser storage when available.

1. Press **−**, then search for `cenario revisao`. The matching conversation remains under **Cenário**.
2. Try **+** and **−** with the search active. Clear the filters to return to the collapsed tree.
3. Choose **Trabalhando**, inspect a status and switch to **Atividade**. Use the footer reset button to restore the examples.

## Installation

Use Orca 1.4.309 or newer. The panel language is Brazilian Portuguese. The distributable folder is [plugin/](plugin/), with its own [manifest](plugin/orca-plugin.json). Orca loads the TypeScript directly. Loading a development folder can override another copy with the same key. Review the files and permissions before approval.

Run these commands from an Orca PowerShell terminal with Git and the session CLI available.

```powershell
git clone https://github.com/dellanio/orca-projetct-explorer.git
Set-Location orca-projetct-explorer
& $env:ORCA_CLI_COMMAND plugin inspect ./plugin --json
& $env:ORCA_CLI_COMMAND plugin dev load ./plugin --json
```

If you consent, run the approval command that your Orca CLI returns for this folder and version. Replace `PLUGIN_KEY` below with the key that Orca reports. You can also open **Project Explorer** from the right sidebar.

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

The plugin has no telemetry. Its only external request is the Git fetch of the work queue you connected; without one, it makes none. It processes names, paths, session titles and status in memory. Orca persists view preferences, including IDs. Titles can contain private text. Review captures before sharing. The plugin requests neither transcripts nor terminal contents. See [Security](SECURITY.md).

## Limitations

Search covers the current host catalog, including collapsed items. Sessions absent from that catalog are outside the search. Some hosts supply partial status, and events may cover only terminal agents. Use refresh to resync. A generic remote connection does not establish a cloud or VPS label. Failure indicators are transient. Above 250 visible rows, the tree switches to a compact layout with status in the conversation label and no separate status buttons. Long titles may be shortened.

## Build

Orca loads the plugin source directly. To generate the offline demo, run `npm ci --ignore-scripts` and `npm run build:preview`. The output is [preview/project-explorer.html](preview/project-explorer.html).

## Tests

For development, use Node.js 24, npm, Chrome and the Orca CLI. No environment file is required.

```powershell
npm ci --ignore-scripts
npm test
```

`npm run test:ci` checks the shared TypeScript model, exercises keyboard navigation, expansion and filtering in Chrome at four widths in both themes and verifies documentation links. The full suite adds generated Orca types, manifest validation, permission checks, worker and panel tests and rendered scenarios on a simulated host. `npm run build:preview` rebuilds the standalone HTML from fictional fixtures. Run `npm run test:preview -- --screenshots` after the build to refresh the six demo images. See [Contributing](CONTRIBUTING.md).

## 📄 License

[MIT](LICENSE)
