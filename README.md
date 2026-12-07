# Planner (plugin do Venore Docks)

Planners com tarefas, responsável, início e entrega. Cada planner mostra as tarefas **por etapa** (A fazer, Em
andamento, Concluídas), em **quadro** ou em **cronograma**.

- **Sozinho:** a tela própria fica em `/planner`. Não há item no menu principal; o link é dado a quem precisa.
- **Com o Colabora:** a equipe entra pela aba **Planner** do Colabora (`/colabora/planner`, também no app) e cada
  chamado ganha o bloco **Planner** no topo da conversa (recolhe; "Editar planner" abre o planner num diálogo, sem sair
  do chamado). O planner criado no chamado aparece também na
  aba Planner. O Colabora é dependência opcional: sem ele, só há planners avulsos.

## Quem vê o quê

| Pessoa | Vê |
|---|---|
| Participante (quem criou, quem recebeu tarefa, quem foi adicionado) | o planner na área do Planner e mexe nele |
| Equipe do chamado (responsável, agentes e gestor do setor) | o planner do chamado, no chamado e pelo link; vira participante na primeira mudança |
| Solicitante do chamado | nada |

As pessoas são identificadas pelo e-mail. Num planner de chamado, qualquer pessoa da equipe do setor pode receber
tarefa. Num planner avulso, só os participantes; "Adicionar pessoa" procura contas aprovadas do portal.

## Instalar

No core, como os outros plugins: dependência `@venore/plugin-fem-planner` por tag no `package.json`, registros
regenerados e o plugin ativado em `/admin/plugins`. O core aplica a migration (schema `planner`) ao instalar.

## Desenvolvimento

Ver `CLAUDE.md`.
