# Changelog

## v0.3.1

- Pacote renomeado para `@venore/plugin-fem-planner` (repositório `venore-docks/venore-plugin-fem-planner`). A key
  continua `planner` (`"venore": { "key": "planner" }` no `package.json`): URLs, permissões, schema e dados não
  mudam. Nome visível segue "Planner".

## v0.3.0

### Novidades
- **Excluir planner**: no fim da página do planner e no rodapé do diálogo "Editar planner" do chamado. Pede um segundo
  clique (que diz quantas tarefas vão junto); tarefas e participantes são apagados com ele. Pode excluir quem pode
  mexer no planner (participante, ou equipe do chamado num planner de chamado). O chamado fica sem planner e pode
  ganhar outro.
- **Bloco do chamado em cartão que recolhe**: `TicketPlannerSection` virou um cartão para o topo da conversa (o
  Colabora v1.28.0 o põe lá). O cabeçalho recolhe e abre a lista; a escolha fica no navegador e vale para todos os
  chamados. Sem planner, uma linha só com "Criar planner".

### Ajustes
- Acompanha o tema Aurora 0.2.7/0.2.8 e o Colabora v1.26.2: os `<select>` e campos de data do detalhe da tarefa usam
  `border-input bg-background` (como o `AgentSelect` do Colabora; a borda de campo passou a ter contraste próprio) e o
  hover das linhas usa `bg-muted` cheio (o `/50` quase não aparecia no modo claro).

## v0.2.0

### Novidades
- **Descrição da tarefa**: campo de texto livre (com quebras de linha, até 4.000 caracteres) no detalhe da tarefa, com
  "Desfazer" como os outros campos. Tarefa com descrição ganha um ícone ao lado do nome. Migration
  `0001_task_description` (coluna `description` em `planner.tasks`).
- **Editar o planner dentro do chamado**: a seção Planner do chamado troca "Abrir planner" por "Editar planner"
  ("Adicionar tarefas" quando está vazio), que abre o planner num diálogo: nova tarefa e a visão "Por etapa", com
  "Iniciar"/"Concluir" e o detalhe de cada tarefa por cima. "Ver as N tarefas" abre o mesmo diálogo. A página inteira
  (quadro, cronograma e pessoas) fica no rodapé do diálogo. Nada muda no Colabora: a seção continua vindo do barrel.

## v0.1.0

Primeira versão.

### Novidades
- **Planners com tarefas**: nome, etapa (A fazer, Em andamento, Concluída), responsável, início e entrega. Cada linha
  tem uma ação só ("Iniciar", "Concluir"), que executa direto e oferece "Desfazer" no aviso. O detalhe da tarefa abre
  num diálogo; excluir pede um segundo clique.
- **Três visões**: "Por etapa" (uma seção por etapa, como a Fila do Colabora), "Quadro" (etapas lado a lado a partir
  do tablet) e "Cronograma" (uma coluna por dia, de hoje até a última entrega, até 42 dias).
- **Área do Planner**: "Minhas tarefas" (em aberto, de qualquer planner, atrasadas primeiro) e os planners de que a
  pessoa participa, com filtro por ligados a chamados e avulsos.
- **Integração opcional com o Colabora**: planner dentro do chamado (um por chamado, criado pela equipe), visível para a
  equipe do chamado; a equipe do setor pode receber tarefas. Sem o Colabora, a tela própria fica em `/planner`, sem item
  no menu principal.
- **Pessoas**: participam quem criou, quem recebeu tarefa e quem foi adicionado ("Adicionar pessoa" procura contas do
  portal).
