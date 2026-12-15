import Link from "next/link";
import type { PlannerLinks } from "../../contracts/types";
import { getPlannedInHandler } from "../../features/get-plan/handler";
import { planHref } from "../../shared/links";

// "Planejado em: <planner>" dentro de um chamado: os planners (fora o do próprio chamado) que têm tarefa ligada a ele.
// Aparecem só os que QUEM ESTÁ VENDO pode abrir (papel em cada planner); sem nenhum, nada é desenhado. Quem chama é o
// Colabora, na tela de um chamado que a pessoa já pode ver.
export async function TicketPlannedIn({ ticketId, links }: { ticketId: number; links: PlannerLinks }) {
  const plans = await getPlannedInHandler(ticketId);
  if (plans.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border bg-card px-4 py-2.5 text-sm text-muted-foreground">
      <span>Planejado em:</span>
      {plans.map((plan, index) => (
        <span key={plan.planId} className="inline-flex min-w-0 items-center gap-1.5">
          {index > 0 && <span aria-hidden>·</span>}
          <Link href={planHref(links, plan.planId)} className="truncate rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            {plan.title}
          </Link>
        </span>
      ))}
    </p>
  );
}
