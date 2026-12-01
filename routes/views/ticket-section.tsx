import type { PlannerLinks, TicketContext } from "../../contracts/types";
import { getTicketPlanHandler } from "../../features/get-plan/handler";
import { formatDay } from "../../shared/dates";
import { planHref } from "../../shared/links";
import { sortTasks } from "../../shared/tasks";
import { AddTaskForm } from "../ui/add-task-form";
import { CreateTicketPlanButton } from "../ui/create-ticket-plan-button";
import { TicketPlanDialog } from "../ui/ticket-plan-dialog";
import { ByStage } from "./plan-board";
import { LIST_CLASS, TaskRow } from "./task-row";

const SHOWN = 4;

// Seção "Planner" dentro do chamado (o Colabora a coloca logo abaixo de "Chamados filhos", com o mesmo desenho:
// título pequeno, resumo em cinza, um botão de contorno e uma lista). Só a equipe do chamado chega aqui: quem chama é
// o Colabora, depois de conferir. Em aberto primeiro; até 4 linhas. "Editar planner" abre o planner num diálogo, sem
// sair do chamado (as ações revalidam o acesso no servidor, como na página do planner); a página inteira fica no
// rodapé do diálogo.
export async function TicketPlannerSection({ context, links }: { context: TicketContext; links: PlannerLinks }) {
  const result = await getTicketPlanHandler(context);
  if (!result.success) {
    return <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Não conseguimos carregar o planner deste chamado agora.</p>;
  }
  const plan = result.data;

  if (!plan) {
    return (
      <section aria-label="Planner" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Planner</h3>
          <CreateTicketPlanButton ticketId={context.ticket.id} />
        </div>
        <p className="text-xs text-muted-foreground">Divida o atendimento em tarefas, com responsável e entrega.</p>
      </section>
    );
  }

  const open = plan.total - plan.done;
  const ordered = [...sortTasks(plan.tasks.filter((task) => task.status !== "done")), ...plan.tasks.filter((task) => task.status === "done")];
  const shown = ordered.slice(0, SHOWN);
  const href = planHref(links, plan.id);

  const summary = `${plan.done} de ${plan.total} ${plan.total === 1 ? "tarefa concluída" : "tarefas concluídas"}${plan.dueDate ? ` · entrega final ${formatDay(plan.dueDate, plan.today)}` : ""}`;

  return (
    <section aria-label="Planner" className="space-y-2">
      <TicketPlanDialog
        title={plan.title}
        summary={summary}
        fullHref={href}
        buttonLabel={plan.total === 0 ? "Adicionar tarefas" : "Editar planner"}
        moreLabel={plan.total > shown.length ? `Ver as ${plan.total} tarefas` : null}
        header={
          <h3 className="text-sm font-semibold text-foreground">
            Planner
            <span className="ms-2 text-xs font-normal text-muted-foreground">
              {plan.total === 0 ? "nenhuma tarefa" : open > 0 ? `${open} de ${plan.total} em aberto` : "todas concluídas"}
            </span>
          </h3>
        }
        list={
          shown.length > 0 ? (
            <ul className={LIST_CLASS}>
              {shown.map((task) => (
                <TaskRow key={task.id} task={task} people={plan.people} today={plan.today} planLabel={plan.title} compact />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Divida o atendimento em tarefas, com responsável, descrição e entrega.</p>
          )
        }
      >
        <AddTaskForm planId={plan.id} />
        <ByStage plan={plan} />
      </TicketPlanDialog>
    </section>
  );
}
