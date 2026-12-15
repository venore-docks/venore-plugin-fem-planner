import type { PlannerLinks, TicketContext } from "../../contracts/types";
import { getTicketExtrasHandler, getTicketPlanHandler } from "../../features/get-plan/handler";
import type { TicketExtras } from "../../features/get-plan/service";
import { formatDay } from "../../shared/dates";
import { planHref } from "../../shared/links";
import { sortTasks } from "../../shared/tasks";
import { AddTaskForm } from "../ui/add-task-form";
import { CreateTicketPlanButton } from "../ui/create-ticket-plan-button";
import { LinkTaskButton } from "../ui/link-task-button";
import { NewLinkedTaskButton } from "../ui/new-linked-task-button";
import { RequesterToggle } from "../ui/requester-toggle";
import { TicketPlanBlock } from "../ui/ticket-plan-block";
import { ByStage } from "./plan-board";
import { TaskRow } from "./task-row";

const SHOWN = 4;

// As tarefas deste chamado em OUTROS planners, dentro do mesmo card (só as dos planners que quem vê pode abrir). A
// linha abre o detalhe da tarefa, como no planner dela.
function Elsewhere({ extras }: { extras: TicketExtras }) {
  if (extras.elsewhere.length === 0) return null;
  return (
    <div>
      <p className="px-4 pt-2.5 text-xs text-muted-foreground">Tarefas deste chamado em outros planners</p>
      <ul className="divide-y">
        {extras.elsewhere.flatMap((group) =>
          group.tasks.map((task) => (
            <TaskRow key={task.id} task={task} people={group.people} today={group.today} plan={{ title: group.title }} planLabel={group.title} compact hideTicket />
          )),
        )}
      </ul>
    </div>
  );
}

// As duas ações secundárias do card: criar a tarefa num planner avulso de quem vê (já ligada) ou ligar uma que já
// existe. Cada uma só aparece para quem tem onde fazer isso.
function Shortcuts({ context, extras }: { context: TicketContext; extras: TicketExtras }) {
  return (
    <>
      {extras.me && extras.addable.length > 0 && (
        <NewLinkedTaskButton
          ticketId={context.ticket.id}
          ticketLabel={`#${context.ticket.number} ${context.ticket.title}`.slice(0, 200)}
          deadline={context.info?.deadline ?? null}
          plans={extras.addable}
          team={context.people}
          me={extras.me}
        />
      )}
      {extras.linkable.length > 0 && <LinkTaskButton ticketId={context.ticket.id} groups={extras.linkable} />}
    </>
  );
}

// Card "Planner" do chamado, na seção "Divisão do trabalho" do Colabora. Sem planner próprio: três ações (criar o planner
// do chamado, nova tarefa num planner de quem vê, vincular uma tarefa que já existe) e as tarefas do chamado em outros
// planners. Com planner próprio: um cartão que recolhe, com até 4 tarefas (em aberto primeiro) e "Editar planner", que
// abre o planner inteiro num diálogo; as tarefas de outros planners e as duas ações secundárias ficam no rodapé. Só a equipe do chamado chega aqui: quem chama é o Colabora, depois de conferir. As ações vindas do navegador
// revalidam o acesso no servidor, como na página do planner.
export async function TicketPlannerSection({ context, links }: { context: TicketContext; links: PlannerLinks }) {
  const [result, extras] = await Promise.all([getTicketPlanHandler(context), getTicketExtrasHandler(context.ticket.id)]);
  if (!result.success) {
    return <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Não conseguimos carregar o planner deste chamado agora.</p>;
  }
  const plan = result.data;

  const hasShortcuts = (extras.me !== null && extras.addable.length > 0) || extras.linkable.length > 0;

  // Sem planner próprio: um card com as três ações (criar o planner do chamado é a principal) e, embaixo, as tarefas
  // deste chamado que já estão em outros planners.
  if (!plan) {
    return (
      <section aria-label="Planner" className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2.5">
          <span className="text-sm font-semibold text-foreground">Planner</span>
          <span className="min-w-0 flex-1 text-xs text-muted-foreground">Divida o atendimento em tarefas, com responsável e entrega.</span>
          <div className="flex w-full flex-wrap items-center gap-1.5">
            <CreateTicketPlanButton ticketId={context.ticket.id} />
            <Shortcuts context={context} extras={extras} />
          </div>
        </div>
        {extras.elsewhere.length > 0 && (
          <div className="border-t pb-1">
            <Elsewhere extras={extras} />
          </div>
        )}
      </section>
    );
  }

  const open = plan.total - plan.done;
  const ordered = [...sortTasks(plan.tasks.filter((task) => task.status !== "done")), ...plan.tasks.filter((task) => task.status === "done")];
  const shown = ordered.slice(0, SHOWN);
  const summary = `${plan.done} de ${plan.total} ${plan.total === 1 ? "tarefa concluída" : "tarefas concluídas"}${plan.dueDate ? ` · entrega final ${formatDay(plan.dueDate, plan.today)}` : ""}`;

  return (
    <TicketPlanBlock
      planId={plan.id}
      title={plan.title}
      summary={summary}
      status={plan.total === 0 ? "nenhuma tarefa" : open > 0 ? `${open} de ${plan.total} em aberto` : "todas concluídas"}
      taskCount={plan.total}
      fullHref={planHref(links, plan.id)}
      canDelete={plan.can.deletePlan}
      buttonLabel={plan.total === 0 ? "Adicionar tarefas" : "Editar planner"}
      moreLabel={plan.total > shown.length ? `Ver as ${plan.total} tarefas` : null}
      footer={
        extras.elsewhere.length > 0 || hasShortcuts ? (
          <>
            <Elsewhere extras={extras} />
            {hasShortcuts && (
              <div className="flex flex-wrap items-center justify-end gap-1.5 px-4 py-2">
                <Shortcuts context={context} extras={extras} />
              </div>
            )}
          </>
        ) : undefined
      }
      list={
        shown.length > 0 ? (
          <ul className="divide-y">
            {shown.map((task) => (
              <TaskRow key={task.id} task={task} people={plan.people} today={plan.today} planLabel={plan.title} compact />
            ))}
          </ul>
        ) : (
          <p className="px-4 py-3 text-xs text-muted-foreground">Nenhuma tarefa ainda. Use “Adicionar tarefas”.</p>
        )
      }
    >
      <AddTaskForm planId={plan.id} />
      {plan.can.requesterView && <RequesterToggle planId={plan.id} shown={plan.showToRequester} />}
      <ByStage plan={plan} />
    </TicketPlanBlock>
  );
}
