# Planner (plugin do Venore Docks)

Planners com tarefas, responsável, início e entrega. Cada planner mostra as tarefas **por etapa** (A fazer, Em
andamento, Concluídas), em **quadro** ou em **cronograma**.

- **Sozinho:** a tela própria fica em `/planner`. Não há item no menu principal; o link é dado a quem precisa.
- **Com o Colabora:** a equipe entra pela aba **Planner** do Colabora (`/colabora/planner`, também no app) e cada
  chamado ganha o bloco **Planner** no topo da conversa (recolhe; "Editar planner" abre o planner num diálogo, sem sair
  do chamado). O planner criado no chamado aparece também na
  aba Planner. O Colabora é dependência opcional: sem ele, só há planners avulsos.

## Quem vê o quê

| Papel | Vê | Pode |
|---|---|---|
| Dono (quem criou ou recebeu a posse) | tudo | tudo: excluir o planner, passar a posse, mudar papéis, convidar e tirar pessoas |
| Gestor | tudo | criar e editar qualquer tarefa, convidar e tirar membros; não exclui o planner |
| Membro | tudo | criar tarefas, editar as dele (as que criou ou que estão com ele) e mudar a etapa de qualquer uma |
| Convidado de tarefa (recebeu tarefa sem participar) | só as tarefas dele, com o nome do planner | mudar a etapa e a descrição da tarefa dele |
| Solicitante do chamado | nada | nada |

As pessoas são identificadas pelo e-mail. O responsável de uma tarefa pode ser qualquer conta aprovada do portal: quem
não participa do planner vira convidado de tarefa, não membro.

- **Planner avulso:** quem cria é o dono. Os papéis ficam em "Gerenciar pessoas" (convidar, tirar, membro ↔ gestor,
  passar a posse).
- **Planner de chamado:** o Colabora manda. Quem o Colabora diz que é da equipe do chamado (o responsável e os gestores
  do setor) é gestor do planner, e dono se foi quem criou. Qualquer outra pessoa é, no máximo, convidada de tarefa. Se
  o chamado é realocado ou muda de setor, os gestores mudam junto, na leitura seguinte.

## Instalar

No core, como os outros plugins: dependência `@venore/plugin-fem-planner` por tag no `package.json`, registros
regenerados e o plugin ativado em `/admin/plugins`. O core aplica a migration (schema `planner`) ao instalar.

## Desenvolvimento

Ver `CLAUDE.md`.

## Tarefa ligada a chamado

Qualquer tarefa, de qualquer planner, pode ser ligada a um chamado do Colabora (campo **Chamado** do modal). O Colabora
manda:

- **Nada do chamado é guardado na tarefa** além do id. Título, estado, responsável e prazo são lidos no Colabora a cada
  tela, em nome de quem está vendo. Quem não pode abrir o chamado vê **"Chamado restrito"**, sem número nem título; um
  planner de chamado restrito aparece sem o nome.
- **Só liga um chamado quem pode abri-lo.** A busca do campo mostra só esses.
- **Divergência vira aviso, nunca correção:** chamado em pausa com tarefa em andamento, responsáveis diferentes,
  entrega depois do prazo do chamado, prazo vencido, chamado finalizado com tarefa aberta. O Planner não muda o estado
  nem o prazo do chamado.
- Sem entrega na tarefa, vale o prazo do chamado como entrega padrão (ao ligar, e nas tarefas novas do planner de
  chamado).
- No chamado, um **card "Planner"** só (`TicketPlannerSection`), com três ações: **Criar planner do chamado** (a
  principal), **Nova tarefa em um planner meu** (cria a tarefa num planner avulso de quem vê, já ligada ao chamado) e
  **Vincular tarefa existente** (aberta, sem chamado e que a pessoa pode editar; regra em `shared/linkable.ts`). Sem
  confirmação, com "Desfazer"; o servidor confere o planner, a tarefa e o chamado de novo, e sem entrega a tarefa
  recebe o prazo do chamado. O card também lista as tarefas do chamado em outros planners (só as que quem vê pode
  abrir); com planner próprio, elas e as duas ações secundárias ficam no rodapé do bloco.

## Histórico do chamado e aviso ao concluir

Com o Colabora ativo, o Planner registra no **Histórico** do chamado (o Colabora guarda; nada vai ao Zammad): planner
criado ou excluído, tarefa ligada, desligada ou excluída, tarefa concluída ou reaberta. Os textos saem de
`shared/ticket-events.ts` e levam só o nome da tarefa. Registrar é acessório: se o Colabora falhar, a ação vale.

Ao **Concluir** um chamado, o Colabora pergunta ao Planner (`countOpenTicketTasks`) quantas tarefas seguem abertas para
ele e mostra o aviso no diálogo. Não bloqueia.

## Plano de atendimento (o que o solicitante vê)

Num planner de chamado, dono e gestores têm a chave **Mostrar ao solicitante** (padrão: desligada). Ligada, o
solicitante vê na tela do chamado o **Plano de atendimento**, só leitura: nome da tarefa, etapa e progresso. Não vão
responsável, datas nem descrição. Cada tarefa tem **Ocultar do solicitante**; tarefa ligada a outro chamado nunca
aparece. As regras são puras (`shared/requester-plan.ts`). Ligar e desligar a chave fica no Histórico do chamado. O
solicitante não recebe aviso quando uma tarefa muda de etapa.

## Avisos no site

O Planner avisa pela **caixa de avisos do core** (`notifyInbox` de `@venore/plugin-sdk/notifications`: alerta no
cabeçalho e lista em `/avisos`). Não é e-mail nem push. Exige um core com a caixa de avisos.

| Evento | Quem recebe |
|---|---|
| Tarefa atribuída (inclusive a convidado de tarefa) | quem recebeu |
| Etapa, entrega ou descrição mudadas por outra pessoa | o responsável pela tarefa |
| Entrou num planner avulso, ou o papel mudou | a pessoa |
| Tarefa vence amanhã / venceu (tarefa agendada, de hora em hora) | o responsável |
| Chamado da tarefa entrou em pausa ou foi finalizado | o responsável, se pode abrir o chamado |
| Tarefa concluída; todas as tarefas do planner de chamado concluídas | os gestores |

Regras (puras, em `shared/notices.ts`): quem gerou o evento não recebe; avisos da mesma tarefa ainda não lidos viram
um só; o link abre a tarefa (`?tarefa=<id>`); o texto leva só o nome da tarefa e o de quem agiu, nunca número, título
ou setor de chamado, nem o nome de um planner de chamado. O estado de um chamado só vai para quem o Colabora confirma
que pode abri-lo (`getPlannerTicketAudience`: responsável, solicitante e gestores do setor).

## Vínculos manuais antigos (script)

Antes do campo **Chamado**, o vínculo era escrito à mão: número no começo do nome (`#37219 …`) e/ou a linha
`Chamado: /colabora/chamado/NNNNN` na descrição. `scripts/detect-ticket-links.ts` lê um planner (padrão: "Colabora -
Correções e melhorias"), lista o que propõe ligar e o que precisa de conferência (conflito entre nome e descrição,
número que não existe) e **não grava nada**. Aplicar é outro comando (`--apply <arquivo> --confirm`), só depois da
aprovação, e gera o SQL de reversão. Uso no cabeçalho do arquivo; regras em `shared/link-detection.ts`.
