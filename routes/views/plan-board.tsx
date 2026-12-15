import Link from "next/link";
import { cn } from "@venore/plugin-sdk/ui";
import type { PlanDetail, PlannerLinks, TaskView } from "../../contracts/types";
import { formatDay, formatWeekday } from "../../shared/dates";
import { planHref, withQuery } from "../../shared/links";
import { STAGES, buildGantt, sortTasks } from "../../shared/tasks";
import { deadlineOverdue } from "../../shared/ticket-sync";
import { AddTaskForm } from "../ui/add-task-form";
import { DeletePlanButton } from "../ui/delete-plan-button";
import { PeopleDialog } from "../ui/people-dialog";
import { RequesterToggle } from "../ui/requester-toggle";
import { LIST_CLASS, STAGE_DOT, TaskRow } from "./task-row";

export type PlanView = "etapa" | "quadro" | "cronograma";

export function parsePlanView(value: string | undefined): PlanView {
  return value === "quadro" || value === "cronograma" ? value : "etapa";
}

const VIEWS: { key: PlanView; label: string }[] = [
  { key: "etapa", label: "Por etapa" },
  { key: "quadro", label: "Quadro" },
  { key: "cronograma", label: "Cronograma" },
];

// Abas sublinhadas (regra de navegação do core): indicador por sombra interna.
function ViewTabs({ base, view }: { base: string; view: PlanView }) {
  return (
    <nav aria-label="Visão do planner" className="flex gap-6 overflow-x-auto border-b text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {VIEWS.map((option) => (
        <Link
          key={option.key}
          href={withQuery(base, { visao: option.key === "etapa" ? undefined : option.key })}
          aria-current={option.key === view ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center rounded-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            option.key === view ? "font-medium text-foreground shadow-[inset_0_-2px_0_var(--color-primary)]" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}

function StageHeader({ status, label, count, hint }: { status: TaskView["status"]; label: string; count: number; hint?: string }) {
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", STAGE_DOT[status])} />
      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
      <span className="text-sm text-muted-foreground tabular-nums">{count}</span>
      {hint && <span className="text-xs text-muted-foreground">· {hint}</span>}
    </header>
  );
}

// "Por etapa": uma seção por etapa, como a Fila "Em aberto" do Colabora. Etapa vazia não aparece. Também é o conteúdo
// do diálogo "Editar planner" do chamado (ticket-section.tsx).
export function ByStage({ plan }: { plan: PlanDetail }) {
  if (plan.tasks.length === 0) {
    return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{plan.can.addTask ? "Nenhuma tarefa ainda. Escreva a primeira acima." : "Nenhuma tarefa com você neste planner."}</p>;
  }
  return (
    <div className="space-y-6">
      {STAGES.map((stage) => {
        const items = sortTasks(plan.tasks.filter((task) => task.status === stage.key));
        if (items.length === 0) return null;
        return (
          <section key={stage.key} className="space-y-2" aria-label={stage.label}>
            <StageHeader status={stage.key} label={stage.label} count={items.length} hint={stage.hint} />
            <ul className={LIST_CLASS}>
              {items.map((task) => (
                <TaskRow key={task.id} task={task} people={plan.people} today={plan.today} planLabel={plan.title} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// "Quadro": as três etapas lado a lado a partir de md; no celular, empilhadas.
function Board({ plan }: { plan: PlanDetail }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {STAGES.map((stage) => {
        const items = sortTasks(plan.tasks.filter((task) => task.status === stage.key));
        return (
          <section key={stage.key} className="min-w-0 space-y-2" aria-label={stage.label}>
            <StageHeader status={stage.key} label={stage.label} count={items.length} />
            {items.length > 0 ? (
              <ul className={LIST_CLASS}>
                {items.map((task) => (
                  <TaskRow key={task.id} task={task} people={plan.people} today={plan.today} planLabel={plan.title} />
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Nenhuma tarefa.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

// "Cronograma": uma coluna por dia (de hoje até a última entrega), uma barra por tarefa com data. Rola na horizontal
// dentro do próprio quadro.
function Timeline({ plan }: { plan: PlanDetail }) {
  const gantt = buildGantt(plan.tasks, plan.today);
  if (gantt.days.length === 0) {
    return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nenhuma tarefa com data. Abra uma tarefa e escolha o início ou a entrega.</p>;
  }
  const columns = { gridTemplateColumns: `minmax(10rem, 14rem) repeat(${gantt.days.length}, minmax(2.5rem, 1fr))` };
  const byId = new Map(plan.tasks.map((task) => [task.id, task]));
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border bg-card">
        <div className="min-w-max">
          <div className="grid border-b text-xs text-muted-foreground" style={columns}>
            <div className="px-3 py-2">Tarefa</div>
            {gantt.days.map((day) => (
              <div key={day} className={cn("px-1 py-2 text-center whitespace-nowrap", day === plan.today && "font-semibold text-foreground")}>
                {formatWeekday(day)}
              </div>
            ))}
          </div>
          {gantt.bars.map((bar) => {
            const task = byId.get(bar.id);
            if (!task) return null;
            return (
              <div key={bar.id} className="grid items-center border-b last:border-b-0" style={columns}>
                <div className="truncate px-3 py-2.5 text-sm text-foreground" title={task.title}>
                  {task.title}
                </div>
                <div
                  className={cn("h-3 rounded-sm", task.status === "done" ? "bg-success" : task.late ? "bg-destructive" : "bg-primary")}
                  style={{ gridRow: 1, gridColumn: `${bar.from + 2} / ${bar.to + 3}` }}
                  title={`${task.title}${task.dueDate ? ` · entrega ${formatDay(task.dueDate, plan.today)}` : ""}`}
                />
              </div>
            );
          })}
        </div>
      </div>
      {gantt.undated.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {gantt.undated.length === 1 ? "1 tarefa sem data fica fora do cronograma." : `${gantt.undated.length} tarefas sem data ficam fora do cronograma.`}
        </p>
      )}
    </div>
  );
}

// O chamado do planner, para quem pode abri-lo: estado, responsável e prazo (vencido = o único sinal colorido).
function TicketLine({ plan }: { plan: PlanDetail }) {
  const info = plan.ticketInfo;
  if (!info) return plan.ticketRestricted ? <p className="text-xs text-muted-foreground">Este planner é de um chamado que você não pode abrir. Você vê só as tarefas que estão com você.</p> : null;
  const overdue = deadlineOverdue(info, plan.today);
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
      <span className="font-medium text-foreground">Chamado #{info.number}</span>
      <span aria-hidden>·</span>
      <span>{info.state.label}</span>
      <span aria-hidden>·</span>
      <span>{info.owner ? `com ${info.owner.name}` : "sem responsável"}</span>
      <span aria-hidden>·</span>
      {info.deadline ? (
        <span className={overdue ? "font-medium text-destructive" : undefined}>
          prazo {formatDay(info.deadline, plan.today)}
          {overdue ? " (vencido)" : ""}
        </span>
      ) : (
        <span>sem prazo</span>
      )}
    </p>
  );
}

// Quem participa. Planner avulso: os nomes e o diálogo das pessoas (papéis, convidar, tirar, passar a posse). Planner de
// chamado: só os nomes, porque as pessoas e os papéis vêm do chamado. Convidado de tarefa: o aviso do que ele vê.
function PeopleLine({ plan }: { plan: PlanDetail }) {
  if (plan.role === "guest") return plan.ticketRestricted ? null : <p className="text-xs text-muted-foreground">Você vê só as tarefas que estão com você neste planner.</p>;
  const names = plan.members.map((member) => member.name).join(", ");
  if (plan.ticket) return <p className="text-xs text-muted-foreground">{names ? `Participam: ${names}. ` : ""}Num planner de chamado, quem gerencia é a equipe do chamado.</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
      <span>Participam: {names}</span>
      <span aria-hidden>·</span>
      <PeopleDialog planId={plan.id} members={plan.members} me={plan.me.email} role={plan.role} can={plan.can} />
    </p>
  );
}

// Conteúdo de um planner: progresso, nova tarefa, pessoas e a visão escolhida. A moldura (título, voltar, "Abrir
// chamado") é de quem chama. O que aparece segue o papel de quem vê (plan.can); o servidor confere de novo em cada ação.
export function PlanBoard({ plan, links, view }: { plan: PlanDetail; links: PlannerLinks; view: PlanView }) {
  const percent = plan.total === 0 ? 0 : Math.round((plan.done / plan.total) * 100);
  const base = planHref(links, plan.id);
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <TicketLine plan={plan} />
        <div className="flex items-center gap-3">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tarefas concluídas">
            <div className="h-full rounded-full bg-foreground/60" style={{ width: `${percent}%` }} />
          </div>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {plan.done} de {plan.total} {plan.total === 1 ? "tarefa" : "tarefas"}
            {plan.dueDate ? ` · entrega final ${formatDay(plan.dueDate, plan.today)}` : ""}
          </span>
        </div>
        {plan.can.addTask && <AddTaskForm planId={plan.id} />}
        <PeopleLine plan={plan} />
        {plan.can.requesterView && <RequesterToggle planId={plan.id} shown={plan.showToRequester} />}
      </div>
      <ViewTabs base={base} view={view} />
      {view === "quadro" ? <Board plan={plan} /> : view === "cronograma" ? <Timeline plan={plan} /> : <ByStage plan={plan} />}
      {plan.can.deletePlan && (
        <div className="border-t pt-4">
          <DeletePlanButton planId={plan.id} taskCount={plan.total} redirectTo={links.home} />
        </div>
      )}
    </div>
  );
}
