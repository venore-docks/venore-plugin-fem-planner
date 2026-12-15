import Link from "next/link";
import type { PlannerLinks } from "../../contracts/types";
import { getLinkableTasksHandler, getPlannedInHandler } from "../../features/get-plan/handler";
import { planHref } from "../../shared/links";
import { LinkTaskButton } from "../ui/link-task-button";

// Linha das tarefas de OUTROS planners dentro de um chamado:
//   "Planejado em: <planner>"  os planners (fora o do próprio chamado) que têm tarefa ligada a ele, só os que QUEM ESTÁ
//                              VENDO pode abrir (papel em cada planner);
//   "Vincular tarefa"          liga a este chamado uma tarefa que já existe num planner avulso de quem está vendo.
// Sem nenhum dos dois, nada é desenhado. Quem chama é o Colabora, na tela de um chamado que a pessoa já pode ver.
export async function TicketPlannedIn({ ticketId, links }: { ticketId: number; links: PlannerLinks }) {
  const [plans, linkable] = await Promise.all([getPlannedInHandler(ticketId), getLinkableTasksHandler()]);
  if (plans.length === 0 && linkable.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-lg border bg-card px-4 py-2.5 text-sm text-muted-foreground">
      <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
        {plans.length > 0 ? (
          <>
            <span>Planejado em:</span>
            {plans.map((plan, index) => (
              <span key={plan.planId} className="inline-flex min-w-0 items-center gap-1.5">
                {index > 0 && <span aria-hidden>·</span>}
                <Link href={planHref(links, plan.planId)} className="truncate rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  {plan.title}
                </Link>
              </span>
            ))}
          </>
        ) : (
          <span className="text-xs">Já tem uma tarefa para isto num planner seu? Ligue-a a este chamado.</span>
        )}
      </p>
      {linkable.length > 0 && <LinkTaskButton ticketId={ticketId} groups={linkable} />}
    </div>
  );
}
