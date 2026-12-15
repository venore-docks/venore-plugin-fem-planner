import type { TaskStatus } from "../contracts/types";
import { isTaskStatus } from "./tasks";

// "Plano de atendimento": o que o SOLICITANTE de um chamado vê do planner dele, só leitura. Puro.
// Regras:
//   - só existe com "Mostrar ao solicitante" ligado no planner (padrão: desligado);
//   - de cada tarefa vai o nome e a etapa, nada mais (sem responsável, datas ou descrição);
//   - tarefa marcada "Ocultar do solicitante" não vai;
//   - tarefa ligada a OUTRO chamado nunca vai, com ou sem a marca.

export type RequesterTaskState = "shown" | "hidden" | "other-ticket";

/** Como uma tarefa de um planner de chamado fica para o solicitante dele. */
export function requesterTaskState(task: { ticketId: number | null; hiddenFromRequester: boolean }, planTicketId: number): RequesterTaskState {
  if (task.ticketId !== null && task.ticketId !== planTicketId) return "other-ticket";
  return task.hiddenFromRequester ? "hidden" : "shown";
}

export type RequesterPlan = { tasks: { id: string; title: string; status: TaskStatus }[]; done: number; total: number };

type Row = { id: string; title: string; status: string; ticketId: number | null; hiddenFromRequester: boolean; position: number };

export function requesterPlanOf(plan: { ticketId: number | null; showToRequester: boolean }, rows: Row[]): RequesterPlan | null {
  const ticketId = plan.ticketId;
  if (ticketId === null || !plan.showToRequester) return null;
  const tasks = rows
    .filter((row) => requesterTaskState(row, ticketId) === "shown")
    .sort((a, b) => a.position - b.position)
    .map((row) => ({ id: row.id, title: row.title, status: isTaskStatus(row.status) ? row.status : ("todo" as const) }));
  return { tasks, done: tasks.filter((task) => task.status === "done").length, total: tasks.length };
}
