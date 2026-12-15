import { cn } from "@venore/plugin-sdk/ui";
import { STATUS_LABEL } from "../../shared/tasks";
import type { RequesterPlan } from "../../shared/requester-plan";
import { STAGE_DOT } from "./task-row";

// "Plano de atendimento": o que o solicitante vê do planner do chamado dele. Só leitura: nome da tarefa, etapa e
// progresso. Quem chama (o Colabora) põe o título da seção e só desenha isto quando `getRequesterPlan` devolveu um
// plano; os dados já vêm sem as tarefas ocultas e sem as de outros chamados.
export function RequesterPlanView({ plan }: { plan: RequesterPlan }) {
  if (plan.total === 0) return <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">A equipe ainda não dividiu este atendimento em tarefas.</p>;
  const percent = Math.round((plan.done / plan.total) * 100);
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tarefas concluídas">
          <div className="h-full rounded-full bg-foreground/60" style={{ width: `${percent}%` }} />
        </div>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {plan.done} de {plan.total} {plan.total === 1 ? "tarefa concluída" : "tarefas concluídas"}
        </span>
      </div>
      <ul className="divide-y border-t">
        {plan.tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className={cn("min-w-0 flex-1 text-sm break-words", task.status === "done" ? "text-muted-foreground line-through" : "text-foreground")}>{task.title}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden className={cn("size-2 rounded-full", STAGE_DOT[task.status])} />
              {STATUS_LABEL[task.status]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
