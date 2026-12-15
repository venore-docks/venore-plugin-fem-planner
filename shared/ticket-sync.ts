import type { TaskStatus, TicketInfo } from "../contracts/types";
import { formatDay } from "./dates";

// Tarefa × chamado ligado. Puro. O Planner NUNCA corrige sozinho nem mexe no chamado: a divergência vira aviso visível
// e quem resolve é a pessoa, no chamado ou na tarefa.

export const PAUSED_STEP = "em_pausa";
export const RESTRICTED_LABEL = "Chamado restrito";

export type SyncWarning = { kind: "closed" | "paused" | "owner" | "past-deadline" | "deadline-overdue"; text: string };

function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

/** O prazo do chamado venceu (chamado ainda aberto)? */
export function deadlineOverdue(info: Pick<TicketInfo, "deadline" | "state">, today: string): boolean {
  return info.deadline !== null && !info.state.closed && info.deadline < today;
}

/**
 * Avisos de uma tarefa frente ao chamado dela. Tarefa concluída não diverge de nada. Chamado encerrado só gera o aviso
 * de encerramento (os outros deixam de fazer sentido).
 */
export function syncWarnings(task: { status: TaskStatus; assigneeEmail: string | null; assigneeName?: string | null; dueDate: string | null }, info: TicketInfo, today: string): SyncWarning[] {
  if (task.status === "done") return [];
  if (info.state.closed) return [{ kind: "closed", text: `O chamado está ${info.state.label.toLowerCase()} e a tarefa segue aberta.` }];
  const warnings: SyncWarning[] = [];
  if (info.state.step === PAUSED_STEP && task.status === "doing") warnings.push({ kind: "paused", text: "O chamado está em pausa. Retome no chamado." });
  if (info.owner && info.owner.email !== task.assigneeEmail) {
    warnings.push({
      kind: "owner",
      text: task.assigneeEmail
        ? `O chamado está com ${firstName(info.owner.name)} e a tarefa com ${firstName(task.assigneeName || task.assigneeEmail)}.`
        : `O chamado está com ${firstName(info.owner.name)} e a tarefa está sem responsável.`,
    });
  }
  if (info.deadline && task.dueDate && task.dueDate > info.deadline) {
    warnings.push({ kind: "past-deadline", text: `A entrega passa do prazo do chamado (${formatDay(info.deadline, today)}).` });
  }
  if (deadlineOverdue(info, today)) warnings.push({ kind: "deadline-overdue", text: `O prazo do chamado venceu em ${formatDay(info.deadline as string, today)}.` });
  return warnings;
}

/** "#37203 · Em pausa · prazo 09/12": o chamado numa linha de metadados. */
export function ticketLine(info: TicketInfo, today: string): string {
  return [`#${info.number}`, info.state.label, info.deadline ? `prazo ${formatDay(info.deadline, today)}` : null].filter(Boolean).join(" · ");
}
