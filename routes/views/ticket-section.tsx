import Link from "next/link";
import type { PlannerLinks, TicketContext } from "../../contracts/types";
import { getTicketPlanHandler } from "../../features/get-plan/handler";
import { planHref } from "../../shared/links";
import { sortTasks } from "../../shared/tasks";
import { CreateTicketPlanButton } from "../ui/create-ticket-plan-button";
import { LIST_CLASS, TaskRow } from "./task-row";

const SHOWN = 4;

// Seção "Planner" dentro do chamado (o Colabora a coloca logo abaixo de "Chamados filhos", com o mesmo desenho:
// título pequeno, resumo em cinza, um botão de contorno e uma lista). Só a equipe do chamado chega aqui: quem chama é
// o Colabora, depois de conferir. Em aberto primeiro; até 4 linhas e o link para o plano inteiro.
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

  return (
    <section aria-label="Planner" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          Planner
          <span className="ms-2 text-xs font-normal text-muted-foreground">
            {plan.total === 0 ? "nenhuma tarefa" : open > 0 ? `${open} de ${plan.total} em aberto` : "todas concluídas"}
          </span>
        </h3>
        <Link
          href={href}
          className="inline-flex h-8 shrink-0 items-center rounded-md border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Abrir planner
        </Link>
      </div>
      {shown.length > 0 ? (
        <ul className={LIST_CLASS}>
          {shown.map((task) => (
            <TaskRow key={task.id} task={task} people={plan.people} today={plan.today} compact />
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Abra o planner para adicionar as tarefas.</p>
      )}
      {plan.total > shown.length && (
        <Link href={href} className="inline-flex rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          Ver as {plan.total} tarefas
        </Link>
      )}
    </section>
  );
}
