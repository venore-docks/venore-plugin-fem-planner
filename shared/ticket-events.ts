import type { TaskStatus } from "../contracts/types";

// Textos dos eventos do Planner que entram no Histórico do chamado (o Colabora mostra "Planner: <texto>"). Puro.
// Levam só o nome da tarefa: nada do nome do planner nem de outro chamado.

const TITLE_MAX = 120;

function quoted(title: string): string {
  return `“${title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title}”`;
}

export const PLAN_CREATED = "planner criado";
export const PLAN_DELETED = "planner excluído";

export function requesterVisibilityEvent(shown: boolean): string {
  return shown ? "plano de atendimento mostrado ao solicitante" : "plano de atendimento ocultado do solicitante";
}

/** Tarefa ligada a um chamado foi excluída. */
export function taskRemovedEvent(title: string): string {
  return `tarefa excluída: ${quoted(title)}`;
}

export type TicketEvent = { ticketId: number; text: string };

/**
 * Eventos de uma mudança de tarefa. `planTicketId` = chamado do planner (tarefa sem vínculo próprio segue ele).
 *   vínculo trocado  "desligada" no chamado antigo e "ligada" no novo
 *   concluída / reaberta  no chamado da tarefa depois da mudança
 */
export function taskChangeEvents(input: {
  title: string;
  planTicketId: number | null;
  before: { ticketId: number | null; status: TaskStatus };
  after: { ticketId: number | null; status: TaskStatus };
}): TicketEvent[] {
  const { title, planTicketId, before, after } = input;
  const events: TicketEvent[] = [];
  if (before.ticketId !== after.ticketId) {
    if (before.ticketId !== null) events.push({ ticketId: before.ticketId, text: `tarefa desligada: ${quoted(title)}` });
    if (after.ticketId !== null) events.push({ ticketId: after.ticketId, text: `tarefa ligada: ${quoted(title)}` });
  }
  const ticketId = after.ticketId ?? planTicketId;
  if (ticketId !== null && before.status !== after.status) {
    if (after.status === "done") events.push({ ticketId, text: `tarefa concluída: ${quoted(title)}` });
    else if (before.status === "done") events.push({ ticketId, text: `tarefa reaberta: ${quoted(title)}` });
  }
  return events;
}
