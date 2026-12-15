# Changelog

## v0.5.0

Exige o Colabora v1.51.0 (que deixa de desenhar a linha "Planejado em" separada). Sem migration.

- Card "Planner" único no chamado, com três ações: "Criar planner do chamado", "Nova tarefa em um planner meu" (a
  tarefa nasce ligada ao chamado, com o prazo dele como entrega sugerida) e "Vincular tarefa existente".
- As tarefas do chamado em outros planners aparecem dentro do card (antes, a linha "Planejado em"); a linha abre o
  detalhe da tarefa.
- Barrel: sai `TicketPlannedIn` (tudo passou para o `TicketPlannerSection`). `addTaskAction` aceita `ticketId`.

## v0.4.2

- "Vincular tarefa" no chamado: na linha "Planejado em", a equipe liga ao chamado uma tarefa que já existe num dos
  planners avulsos dela (aberta, sem chamado e que ela pode editar). Sem migration e sem mudança no barrel.

## v0.4.1

- Correção: as contributions do plugin importavam um módulo `server-only` (lembretes de entrega), o que quebrava quem
  lê as contributions fora do Next (testes de integração do core). O lembrete agora é carregado só quando o cron roda.

## v0.4.0

Exige o core com a caixa de avisos (`notifyInbox`) e, para a integração completa, o Colabora v1.50.0. Migrations
`0002` e `0003` (reversão manual em `migrations/down/`).

### Novidades
- **Papéis no planner**: dono, gestor, membro e convidado de tarefa (tabela no README). Quem recebe uma tarefa sem
  participar do planner vê só essa tarefa. Num planner de chamado, o papel vem do Colabora a cada leitura: o
  responsável e os gestores do setor são gestores e mudam com a realocação. Passar a posse, mudar papel e tirar pessoa
  no diálogo de pessoas.
- **Tarefa ligada a chamado**: campo "Chamado" no modal, com busca só nos chamados que a pessoa pode abrir. Estado,
  responsável e prazo do chamado na linha, no cabeçalho do planner de chamado e em "Minhas tarefas"; divergências viram
  aviso (chamado em pausa, responsáveis diferentes, entrega depois do prazo, prazo vencido, chamado finalizado). O prazo
  do chamado vira a entrega padrão. Sem acesso ao chamado: "Chamado restrito", sem número nem título.
- **"Planejado em"** dentro do chamado: os outros planners com tarefa ligada a ele.
- **Histórico do chamado**: planner criado ou excluído, tarefa ligada, desligada, excluída, concluída ou reaberta.
- **Plano de atendimento** para o solicitante, com "Mostrar ao solicitante" (planner) e "Ocultar do solicitante"
  (tarefa). Só nome, etapa e progresso.
- **Avisos no site** (caixa de avisos do core): tarefa atribuída, tarefa alterada por outra pessoa, entrada em planner
  ou mudança de papel, vence amanhã ou venceu, chamado em pausa ou finalizado, tarefa concluída para os gestores.
  Agrupados por tarefa, com link direto; quem gera o evento não recebe; nenhum texto leva dado de chamado.
- **Script de vínculos antigos** (`scripts/detect-ticket-links.ts`): lista os vínculos escritos à mão no nome ou na
  descrição; aplicar é um passo separado, com reversão.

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
