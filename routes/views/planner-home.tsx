import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { EmptyState, cn } from "@venore/plugin-sdk/ui";
import type { PlanSummary, PlannerLinks } from "../../contracts/types";
import { getPlannerHomeHandler } from "../../features/get-planner-home/handler";
import { formatDay, todayIso } from "../../shared/dates";
import { planHref, withQuery } from "../../shared/links";
import { LIST_CLASS, TaskRow } from "./task-row";

export type PlannerFilter = "todos" | "chamados" | "avulsos";

export function parsePlannerFilter(value: string | undefined): PlannerFilter {
  return value === "chamados" || value === "avulsos" ? value : "todos";
}

const FILTERS: { key: PlannerFilter; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "chamados", label: "Ligados a chamados" },
  { key: "avulsos", label: "Avulsos" },
];

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active ? "border-foreground/40 bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

function PlanRow({ plan, href, today }: { plan: PlanSummary; href: string; today: string }) {
  const meta = [
    plan.ticket ? `Chamado #${plan.ticket.number}${plan.ticket.group ? ` · ${plan.ticket.group}` : ""}${plan.ticketInfo ? ` · ${plan.ticketInfo.state.label}` : ""}` : "Avulso",
    plan.total === 0 ? "sem tarefas" : `${plan.done} de ${plan.total} tarefas`,
    plan.dueDate ? `entrega ${formatDay(plan.dueDate, today)}` : null,
  ].filter(Boolean);
  const percent = plan.total === 0 ? 0 : Math.round((plan.done / plan.total) * 100);
  return (
    <li>
      <Link href={href} className="group flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block truncate text-sm font-medium text-foreground">{plan.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {plan.late > 0 && <span className="font-medium text-destructive">{plan.late === 1 ? "1 atrasada" : `${plan.late} atrasadas`} · </span>}
            {meta.join(" · ")}
          </span>
        </span>
        <span className="hidden w-24 sm:block" aria-hidden>
          <span className="block h-1 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-foreground/60" style={{ width: `${percent}%` }} />
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </Link>
    </li>
  );
}

// Área do Planner: "Minhas tarefas" (em aberto, de qualquer planner) e os planners de que a pessoa participa. A moldura
// (título, abas, "Novo planner") é de quem chama: o Colabora ou a tela própria.
export async function PlannerHome({ links, filter }: { links: PlannerLinks; filter: PlannerFilter }) {
  const result = await getPlannerHomeHandler();
  if (!result.success) {
    return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{result.error.message}</p>;
  }
  const { myTasks, plans } = result.data;
  const today = todayIso();
  const late = myTasks.filter((task) => task.late).length;
  const shownPlans = plans.filter((plan) => filter === "todos" || (filter === "chamados" ? plan.ticket !== null : plan.ticket === null));

  if (plans.length === 0 && myTasks.length === 0) {
    return (
      <EmptyState
        icon={<ListChecks className="size-6" />}
        title="Nenhum planner ainda"
        description="Crie um planner avulso aqui ou, num chamado, use a seção Planner para dividir o atendimento em tarefas."
      />
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3" aria-labelledby="planner-mine">
        <div className="space-y-1">
          <h2 id="planner-mine" className="text-lg font-semibold tracking-tight text-foreground">
            Minhas tarefas
          </h2>
          <p className="text-sm text-muted-foreground">
            {myTasks.length === 0 ? "Nada em aberto com você." : `${myTasks.length} com você${late > 0 ? ` · ${late} ${late === 1 ? "atrasada" : "atrasadas"}` : ""}`}
          </p>
        </div>
        {myTasks.length > 0 && (
          <ul className={LIST_CLASS}>
            {myTasks.map((task) => (
              <TaskRow key={task.id} task={task} people={[]} today={today} plan={{ title: task.planTitle }} planHref={planHref(links, task.planId)} />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="planner-plans">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="planner-plans" className="text-lg font-semibold tracking-tight text-foreground">
            Planners
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar planners">
            {FILTERS.map((option) => (
              <FilterChip key={option.key} href={withQuery(links.home, { filtro: option.key === "todos" ? undefined : option.key })} active={filter === option.key}>
                {option.label}
              </FilterChip>
            ))}
          </div>
        </div>
        {shownPlans.length > 0 ? (
          <ul className={LIST_CLASS}>
            {shownPlans.map((plan) => (
              <PlanRow key={plan.id} plan={plan} href={planHref(links, plan.id)} today={today} />
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nenhum planner neste filtro.</p>
        )}
      </section>
    </div>
  );
}
