import type { PlannerLinks, TicketContext } from "../../contracts/types";
import { getTicketPlanHandler } from "../../features/get-plan/handler";
import { formatDay } from "../../shared/dates";
import { planHref } from "../../shared/links";
import { sortTasks } from "../../shared/tasks";
import { AddTaskForm } from "../ui/add-task-form";
import { CreateTicketPlanButton } from "../ui/create-ticket-plan-button";
import { RequesterToggle } from "../ui/requester-toggle";
import { TicketPlanBlock } from "../ui/ticket-plan-block";
import { ByStage } from "./plan-board";
import { TaskRow } from "./task-row";

const SHOWN = 4;

// Bloco "Planner" do chamado. O Colabora o põe no TOPO da coluna da conversa (não na barra de propriedades): um
// cartão que recolhe, com até 4 tarefas (em aberto primeiro) e "Editar planner", que abre o planner inteiro num
// diálogo. Só a equipe do chamado chega aqui: quem chama é o Colabora, depois de conferir. As ações vindas do navegador
// revalidam o acesso no servidor, como na página do planner.
export async function TicketPlannerSection({ context, links }: { context: TicketContext; links: PlannerLinks }) {
  const result = await getTicketPlanHandler(context);
  if (!result.success) {
    return <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Não conseguimos carregar o planner deste chamado agora.</p>;
  }
  const plan = result.data;

  // Sem planner: uma linha só, para não pesar no topo de todo chamado.
  if (!plan) {
    return (
      <section aria-label="Planner" className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-lg border bg-card px-4 py-2.5">
        <span className="text-sm font-semibold text-foreground">Planner</span>
        <span className="min-w-0 flex-1 text-xs text-muted-foreground">Divida o atendimento em tarefas, com responsável e entrega.</span>
        <CreateTicketPlanButton ticketId={context.ticket.id} />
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
