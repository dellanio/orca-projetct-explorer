<div align="center">

<img src="assets/icon.svg" alt="Project Explorer" width="112" />

# Project Explorer

**Encontre as conversas que aguardam sua resposta nos projetos do Orca.**

[![Orca 1.4.309+](https://img.shields.io/badge/Orca-1.4.309%2B-4475BA.svg?style=flat)](plugin/orca-plugin.json) [![Plugin 0.1.0](https://img.shields.io/badge/Plugin-0.1.0-087E83.svg?style=flat)](plugin/orca-plugin.json) [![UI PT_BR](https://img.shields.io/badge/UI-PT_BR-535BAD.svg?style=flat)](plugin/orca-plugin.json) [![License MIT](https://img.shields.io/badge/License-MIT-218553.svg?style=flat)](LICENSE)

*Um painel adicional à direita, com a lateral original do Orca intacta.*

[English](README.md) · [Demonstração offline](preview/project-explorer.html)

</div>

---

## 📸 Conheça o painel

Estas capturas vêm da [demonstração offline](preview/project-explorer.html). Todos os projetos, conversas e estados são fictícios. O Orca desenha o plugin com controles nativos, por isso as cores e o espaçamento dependem do tema.

<div align="center">
<table>
<tr><th>+ Expandir todos · Árvore expandida</th><th>− Retrair todos · Pendências por categoria</th></tr>
<tr><td align="center" valign="top"><a href="preview/expandido.png"><img src="preview/expandido.png" width="380" alt="Foco no botão de mais com conversas agrupadas por projeto e workspace" /></a></td><td align="center" valign="top"><a href="preview/retraido.png"><img src="preview/retraido.png" width="380" alt="Foco no botão de menos com seis categorias fechadas e as pendências" /></a></td></tr>
<tr><th>Atividade · Precisa de você</th><th>320 px · Trabalhando no tema claro</th></tr>
<tr><td align="center" valign="top"><a href="preview/pendencias.png"><img src="preview/pendencias.png" width="380" alt="Cinco conversas em espera com nomes de projetos e estados" /></a></td><td align="center" valign="top"><a href="preview/estreito.png"><img src="preview/estreito.png" width="292" alt="Quatro frentes encontradas com o filtro Trabalhando ativo" /></a></td></tr>
</table>

[Um workspace com três conversas](preview/arvore.png) · [Mesmo título em dois workspaces](preview/workspaces.png)

</div>

## Mesa de trabalho

O painel tem duas seções, **Workspaces Locais** (a árvore) e **Mesa de Trabalho**. Minimize qualquer uma para ver só o cabeçalho com as contagens, ou aperte ⤢ para dar a ela toda a altura e ⤡ para voltar às duas.

A Mesa começa minimizada e é somente leitura. Ela agrupa tarefas por projeto em abas Acompanhamento e Backlog. Escolha um só projeto na combobox e combine filtros para ver o que precisa de você, está em andamento, bloqueado ou concluído; as contagens dos filtros seguem o projeto escolhido. **Bloqueados** inclui também tarefas em espera que não dependem da sua resposta. Conecte a fila uma vez pelo terminal, com o seu acesso Git:

```powershell
node scripts/mesa-projection.mjs --remote <queue-repository-url>
```

Isso guarda o endereço da fila, um espelho privado e a última leitura em `~/.orca-project-explorer`. A partir daí, o botão de atualizar da seção busca a fila, e abrir a Mesa também busca quando a leitura tem mais de cinco minutos. O worker executa o Git com as suas credenciais salvas, nunca pede login e nunca escreve na fila. Nada roda por agendamento. Se a busca falhar, a última leitura permanece e o cabeçalho mostra um alerta; leituras com mais de uma hora também são marcadas. Passe o mouse no alerta para ver o motivo, o horário e o commit da fila.

`--mirror` e `--out` gravam em outros caminhos, que o painel não usa; caminhos dentro de um repositório são recusados.

## 🔎 Qual conversa precisa de resposta?

No mesmo projeto, uma conversa pode aguardar sua resposta enquanto uma tarefa continua em execução e outro turno já terminou. Dois workspaces podem até ter conversas com o mesmo título. O Project Explorer mostra cada conversa junto de seu projeto, workspace e estado atual.

Em **Projetos**, uma *frente* é uma conversa ou atividade informada pelo Orca. Projetos sem workspace continuam visíveis. Com um workspace, as conversas aparecem diretamente sob o projeto. Com dois ou mais, cada workspace ganha um ramo, inclusive os vazios. A árvore conta os workspaces **antes de filtrar**, preservando o contexto mesmo quando só há um resultado.

## Como usar o painel

| Controle | O que acontece |
| --- | --- |
| **+ Expandir todos** | Abre todas as categorias, projetos e workspaces com filhos nos resultados atuais. |
| **− Retrair todos** | Fecha todos esses ramos, inclusive os internos. Ao reabrir uma categoria, os projetos continuam fechados. Nenhum dos botões abre conversas. |
| **Busca** | Encontra projetos, categorias, workspaces e títulos de conversas, inclusive nos ramos fechados. Ignora acentos e diferenças entre maiúsculas e minúsculas. |
| **Precisa de você** · **Trabalhando** · **Finalizados** | Mostram turnos em espera ou bloqueados, em execução ou encerrados. Um turno encerrado pode pertencer a um projeto em andamento. **Problemas** indica falhas confirmadas por eventos. |
| **Favoritos** · **…** | Abra os detalhes do projeto para favoritar ou corrigir a categoria sugerida pelo nome e pelo caminho. Combine favoritos com busca e um estado. |
| **Atividade** | Lista primeiro os turnos em espera, depois os demais estados, do mais recente ao mais antigo em cada grupo. Os controles da árvore ficam em **Projetos**. |
| **Atualizar** | Solicita o catálogo atualizado ao Orca. |

**Entenda as contagens.** Os botões de filtro contam o catálogo inteiro. O resumo conta projetos e frentes que correspondem aos filtros, mesmo com ramos fechados. Uma linha com **1 de 3** indica que uma das três frentes corresponde à seleção. Ramos fechados indicam quantas respostas estão pendentes.

**Preserve sua posição.** A busca e os filtros de estado abrem os ramos correspondentes automaticamente. O filtro **Favoritos** sozinho começa com a árvore salva. Alterações na expansão durante a filtragem são temporárias. Use **Limpar filtros** para voltar à disposição salva. O Orca guarda a expansão sem filtros, os favoritos, as categorias ajustadas, a visualização e o filtro de estado.

**Navegue.** Use Tab para chegar a um controle e Enter ou Espaço para ativá-lo. Navegue pela árvore com as setas. Na árvore normal, selecione o estado para ler detalhes sem trocar de workspace. Selecione o título de uma conversa para solicitar foco no terminal existente. **Para um chat sem terminal, o plugin abre o workspace e você escolhe a conversa no Orca.** Ele nunca inicia ou retoma sessões.

## Experimente offline

Baixe [project-explorer.html](preview/project-explorer.html) pelo botão **Download raw file** do GitHub e abra o arquivo no navegador. Ele inclui ícones, estilos e exemplos. A demonstração usa o mesmo modelo de filtros e agrupamento do plugin. A navegação é simulada e as preferências ficam no armazenamento local do navegador quando disponível.

1. Pressione **−** e busque `cenario revisao`. A conversa encontrada continua sob **Cenário**.
2. Experimente **+** e **−** com a busca ativa. Limpe os filtros para voltar à árvore retraída.
3. Selecione **Trabalhando**, confira os detalhes de um estado e abra **Atividade**. Use o botão do rodapé para restaurar os exemplos.

## Instalação

Use Orca 1.4.309 ou posterior. O painel está em português do Brasil. A pasta distribuível é [plugin/](plugin/), com seu próprio [manifesto](plugin/orca-plugin.json). O Orca carrega o TypeScript diretamente. Carregar uma pasta de desenvolvimento pode substituir outra cópia com a mesma chave. Confira os arquivos e permissões antes de aprovar.

Execute os comandos em um terminal PowerShell do Orca com Git e o CLI da sessão disponíveis.

```powershell
git clone https://github.com/dellanio/orca-projetct-explorer.git
Set-Location orca-projetct-explorer
& $env:ORCA_CLI_COMMAND plugin inspect ./plugin --json
& $env:ORCA_CLI_COMMAND plugin dev load ./plugin --json
```

Se concordar, execute o comando de aprovação retornado pelo seu Orca para essa pasta e versão. Substitua `PLUGIN_KEY` pela chave informada pelo Orca. Você também pode abrir **Project Explorer** na lateral direita.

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

O plugin não envia telemetria. Sua única requisição externa é a busca por Git da fila que você conectou; sem ela, não faz nenhuma. Processa nomes, caminhos, títulos das sessões e estados em memória. O Orca persiste preferências da visualização, incluindo identificadores. Os títulos podem conter texto privado. Revise capturas antes de compartilhar. O plugin não solicita transcrições nem conteúdo do terminal. Consulte [Segurança](SECURITY.md).

## Limitações

A busca inclui os itens recolhidos do catálogo atual do host. Sessões ausentes do catálogo ficam fora da busca. Alguns hosts fornecem dados parciais e os eventos podem cobrir apenas agentes de terminal. Use o botão de atualizar para sincronizar. Uma conexão remota genérica não identifica nuvem ou VPS. Os avisos de falha são temporários. Acima de 250 linhas visíveis, a árvore usa o modo compacto, com o estado no título da conversa e sem botões de estado separados. Títulos longos podem ser abreviados.

## Compilação

O Orca carrega o código do plugin diretamente. Para gerar a demonstração offline, execute `npm ci --ignore-scripts` e `npm run build:preview`. A saída fica em [preview/project-explorer.html](preview/project-explorer.html).

## Testes

Para desenvolver, use Node.js 24, npm, Chrome e o CLI do Orca. Não é necessário configurar um arquivo de ambiente.

```powershell
npm ci --ignore-scripts
npm test
```

`npm run test:ci` confere o modelo TypeScript compartilhado, testa teclado, expansão e filtros no Chrome em quatro larguras e nos dois temas e verifica os links da documentação. A suíte completa acrescenta tipos gerados pelo Orca, validação do manifesto, permissões, testes de worker e painel e cenários renderizados em host simulado. `npm run build:preview` recria o HTML autônomo com dados fictícios. Após gerar o HTML, execute `npm run test:preview -- --screenshots` para atualizar as seis capturas. Consulte [Contribuição](CONTRIBUTING.md).

## 📄 Licença

[MIT](LICENSE)
