import Link from "next/link";
import { AlignLeft } from "lucide-react";
import { cn } from "@venore/plugin-sdk/ui";
import type { Person, TaskStatus, TaskView } from "../../contracts/types";
import { dueLabel, formatDay } from "../../shared/dates";
import { STATUS_LABEL } from "../../shared/tasks";
import { RESTRICTED_LABEL, ticketLine } from "../../shared/ticket-sync";
import { AdvanceButton } from "../ui/advance-button";
import { TaskDialog } from "../ui/task-dialog";

// Lista padrão (regra de design do core): um cartão, linhas separadas por divisórias.
export const LIST_CLASS = "divide-y overflow-hidden rounded-lg border bg-card";

// Cor de cada etapa: só a bolinha (selo neutro). Tokens do tema.
export const STAGE_DOT: Record<TaskStatus, string> = { todo: "bg-chart-2", doing: "bg-primary", done: "bg-success" };

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-foreground">
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", STAGE_DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

// Metadados da linha (regra: título + 2 ou 3 metadados, um sinal por item). O único sinal colorido é o atraso.
// O chamado entra quando é um vínculo da própria tarefa ou quando a lista mistura planners ("Minhas tarefas"): dentro
// de um planner de chamado ele já está no cabeçalho. Sem acesso ao chamado: "Chamado restrito", sem número nem título.
function TaskMeta({ task, today, plan, hideTicket }: { task: TaskView; today: string; plan?: { title: string }; hideTicket?: boolean }) {
  const parts: React.ReactNode[] = [];
  if (task.late && task.dueDate) {
    parts.push(
      <span key="late" className="font-medium text-destructive">
        {dueLabel(task.dueDate, today)}
      </span>,
    );
  }
  parts.push(<span key="who">{task.assignee ? firstName(task.assignee.name) : "sem responsável"}</span>);
  if (task.dueDate && !task.late) parts.push(<span key="due">{task.status === "done" ? `entrega ${formatDay(task.dueDate, today)}` : `${dueLabel(task.dueDate, today)} (${formatDay(task.dueDate, today)})`}</span>);
  if (task.ticket && !hideTicket && (task.ticket.linked || plan)) {
    parts.push(<span key="ticket" className="whitespace-nowrap">{task.ticket.info ? `chamado ${ticketLine(task.ticket.info, today)}` : RESTRICTED_LABEL}</span>);
  }
  if (task.requester?.state === "hidden") parts.push(<span key="hidden" className="whitespace-nowrap">oculta do solicitante</span>);
  if (plan) parts.push(<span key="plan" className="truncate">{plan.title}</span>);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
      {parts.map((part, index) => (
        <span key={index} className="inline-flex min-w-0 items-center gap-1.5">
          {index > 0 && <span aria-hidden>·</span>}
          {part}
        </span>
      ))}
    </span>
  );
}

const TRIGGER_CLASS = "min-w-0 flex-1 space-y-0.5 rounded-sm text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// Uma tarefa: título e metadados abrem o detalhe; à direita a ação da etapa (ou o selo, na lista compacta do chamado).
// `plan` põe o planner nos metadados e `planHref` faz o nome levar a ele ("Minhas tarefas", que mistura planners).
export function TaskRow({
  task,
  people,
  today,
  compact = false,
  plan,
  planHref,
  planLabel,
  hideTicket = false,
}: {
  task: TaskView;
  people: Person[];
  today: string;
  compact?: boolean;
  plan?: { title: string };
  planHref?: string;
  /** Subtítulo do diálogo da tarefa (o nome do planner). */
  planLabel?: string;
  /** Sem o chamado nos metadados (a lista já está dentro dele). */
  hideTicket?: boolean;
}) {
  const title = (
    <span className={cn("flex min-w-0 items-center gap-1.5 text-sm font-medium", task.status === "done" ? "text-muted-foreground" : "text-foreground")}>
      <span className="truncate">{task.title}</span>
      {task.description && <AlignLeft className="size-3.5 shrink-0 text-muted-foreground" role="img" aria-label="Tem descrição" />}
    </span>
  );
  // Divergência com o chamado: pede ação de alguém, então é o sinal colorido da linha (junto do atraso).
  const meta = (
    <>
      <TaskMeta task={task} today={today} plan={plan} hideTicket={hideTicket} />
      {task.warnings.map((warning) => (
        <span key={warning} className="block text-xs text-warning">
          {warning}
        </span>
      ))}
    </>
  );
  return (
    <li className={cn("flex gap-2 px-4 py-3", compact ? "items-center" : "flex-col sm:flex-row sm:items-center sm:gap-4")}>
      {planHref ? (
        <Link href={planHref} className={cn(TRIGGER_CLASS, "hover:[&>span:first-child]:underline")}>
          {title}
          {meta}
        </Link>
      ) : (
        <TaskDialog task={task} people={people} planLabel={planLabel ?? plan?.title}>
          <button type="button" className={cn(TRIGGER_CLASS, "hover:[&>span:first-child]:underline")}>
            {title}
            {meta}
          </button>
        </TaskDialog>
      )}
      <div className="shrink-0">{compact || !task.can.advance ? <StatusBadge status={task.status} /> : <AdvanceButton taskId={task.id} status={task.status} />}</div>
    </li>
  );
}
