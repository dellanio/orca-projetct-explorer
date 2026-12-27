<div align="center">

<img src="assets/icon.svg" alt="Project Explorer" width="112" />

# Project Explorer

**Descubra quais conversas aguardam sua resposta em todos os projetos do Orca.**

[![Orca 1.4.309+](https://img.shields.io/badge/Orca-1.4.309%2B-4475BA.svg?style=flat)](plugin/orca-plugin.json) [![Plugin 0.1.0](https://img.shields.io/badge/Plugin-0.1.0-087E83.svg?style=flat)](plugin/orca-plugin.json) [![UI PT_BR](https://img.shields.io/badge/UI-PT_BR-535BAD.svg?style=flat)](plugin/orca-plugin.json) [![License MIT](https://img.shields.io/badge/License-MIT-218553.svg?style=flat)](LICENSE)

*Um painel adicional à direita, com a lateral original do Orca intacta.*

[English](README.md) · [Demonstração offline](preview/project-explorer.html)

</div>

---

## 📸 Uma árvore que acompanha o projeto

Estas capturas vêm da [demonstração interativa](preview/project-explorer.html) com dados inteiramente fictícios. Baixe o HTML e abra no navegador para experimentar sem instalar. A demonstração e o plugin compartilham a lógica da árvore. O Orca desenha os controles nativos do plugin.

<table>
<tr><th>Um workspace · três sessões</th><th>Vários workspaces · sessões com o mesmo título</th></tr>
<tr><td valign="top"><img width="380" src="preview/arvore.png" alt="Três conversas diretamente no projeto" /></td><td valign="top"><img width="380" src="preview/workspaces.png" alt="Workspaces separados, incluindo um vazio" /></td></tr>
</table>

[Ver pendências](preview/pendencias.png) · [Ver em 320 px](preview/estreito.png)

## 🔎 Como funciona

| Workspaces no projeto | O que aparece na árvore |
| --- | --- |
| Nenhum | O projeto continua visível, com indicação de que está vazio. |
| Um | As sessões aparecem diretamente sob o projeto. |
| Dois ou mais | Cada workspace tem um ramo recolhível independente, inclusive os vazios. |

A árvore conta os workspaces **antes de filtrar**. Experimente buscar `cenario revisao` na demonstração. Só aparece a conversa correspondente em **Cenário**, e o workspace continua visível. Limpe a busca para recuperar a expansão anterior. Conversas de mesmo título em workspaces diferentes mantêm seus destinos.

- **Projetos** agrupa pelo nome e pelo caminho. Selecione um projeto na árvore nativa para favoritar ou corrigir a categoria. O plugin lembra essas escolhas e os ramos expandidos.
- **Atividade** mostra primeiro os turnos em espera, ordenados por atividade recente dentro de cada estado. **Precisa de você** inclui agentes bloqueados ou aguardando resposta. **Trabalhando** indica execução. **Finalizados** indica o fim do último turno. A conclusão do projeto fica a seu critério.
- Os totais de pendências permanecem visíveis nos ramos recolhidos. Combine um estado com **Favoritos**. **Problemas** aparece quando um evento confirma falha. Dados parciais recebem um aviso.
- Selecione uma sessão para focar um terminal existente. Para um chat sem terminal, o plugin abre o workspace e você escolhe a conversa. Ele nunca inicia ou retoma sessões.

## Instalação

Use Orca 1.4.309 ou posterior. O painel está em português do Brasil. A pasta distribuível é [plugin/](plugin/), com seu próprio [manifesto](plugin/orca-plugin.json). O Orca carrega o TypeScript diretamente. Execute os comandos em um terminal PowerShell do Orca com Git e o CLI da sessão disponíveis.

```powershell
git clone https://github.com/dellanio/orca-projetct-explorer.git
Set-Location orca-projetct-explorer
& $env:ORCA_CLI_COMMAND plugin inspect ./plugin --json
& $env:ORCA_CLI_COMMAND plugin dev load ./plugin --json
```

Confira as permissões abaixo. Se concordar, execute o comando de aprovação retornado pelo seu Orca para essa pasta e versão. Substitua `PLUGIN_KEY` pela chave informada pelo Orca. Você também pode abrir **Project Explorer** na lateral direita.

```powershell
& $env:ORCA_CLI_COMMAND plugin list --json
& $env:ORCA_CLI_COMMAND plugin open "PLUGIN_KEY" --panel project-explorer --json
```

O modo de desenvolvimento recarrega automaticamente alterações na pasta autorizada. Use uma cópia confiável. Para removê-la, execute `& $env:ORCA_CLI_COMMAND plugin dev unload ./plugin --json` na raiz do repositório.

## 🔒 Permissões e privacidade

| Acesso | Finalidade |
| --- | --- |
| `trusted-worker` | Executa o [worker](plugin/src/worker.ts) em um processo Node com o acesso da sua conta ao sistema operacional. |
| `workspace:read` | Lista projetos, workspaces, caminhos e estados dos workspaces. |
| `agent:read` | Lê estados, títulos, identificadores e alterações dos agentes por workspace. |
| `workspace:write` | Necessária para abrir workspaces e focar terminais. O Orca também concede ações mais amplas, como renomear workspaces e ocultar projetos. O worker usa somente os dois métodos de navegação. |

O plugin não envia telemetria nem faz requisições externas. Processa nomes, caminhos, títulos das sessões e estados em memória. O Orca persiste preferências da visualização, incluindo identificadores. Os títulos podem conter texto privado. Revise capturas antes de compartilhar. O plugin não solicita transcrições nem conteúdo do terminal. Consulte [Segurança](SECURITY.md).

## Limitações

A busca inclui os itens recolhidos do catálogo atual do host. Sessões ausentes do catálogo ficam fora da busca. Alguns hosts fornecem dados parciais e os eventos podem cobrir apenas agentes de terminal. Use o botão de atualizar para sincronizar. Uma conexão remota genérica não identifica nuvem ou VPS. Os avisos de falha são temporários.

## Compilação

O Orca carrega o código do plugin diretamente. Para gerar a demonstração offline, execute `npm ci --ignore-scripts` e `npm run build:preview`. A saída fica em [preview/project-explorer.html](preview/project-explorer.html).

## Testes

Para desenvolver, use Node.js 24, npm, Chrome e o CLI do Orca. O arquivo de ambiente é opcional.

```powershell
npm ci --ignore-scripts
npm test
```

`npm run test:ci` confere o modelo TypeScript compartilhado, testa a interface offline no Chrome e verifica os links da documentação. A suíte completa acrescenta tipos gerados pelo Orca, validação do manifesto, permissões, testes de worker e painel e cenários renderizados em host simulado. `npm run build:preview` recria o HTML autônomo com dados fictícios. Consulte [Contribuição](CONTRIBUTING.md).

## 📄 Licença

[MIT](LICENSE)
