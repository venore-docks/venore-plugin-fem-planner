import { isIsoDay } from "../../shared/dates";
import { DESCRIPTION_MAX, cleanDescription, cleanTitle, isTaskStatus, normalizeEmail } from "../../shared/tasks";
import type { TaskChanges } from "./service";

// Validação dos campos de uma tarefa vindos do navegador. Puro.

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

function parseDate(value: unknown, label: string): Parsed<string | null | undefined> {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null || value === "") return { ok: true, value: null };
  return isIsoDay(value) ? { ok: true, value } : { ok: false, message: `${label} inválida.` };
}

export function parseTaskChanges(raw: Record<string, unknown>): Parsed<TaskChanges> {
  const changes: TaskChanges = {};
  if (raw.title !== undefined) {
    const title = cleanTitle(raw.title);
    if (!title) return { ok: false, message: "A tarefa precisa de um nome." };
    changes.title = title;
  }
  if (raw.description !== undefined) {
    const description = raw.description === null ? "" : raw.description;
    if (typeof description !== "string") return { ok: false, message: "Descrição inválida." };
    if (description.length > DESCRIPTION_MAX * 2) return { ok: false, message: "A descrição está longa demais." };
    changes.description = cleanDescription(description);
  }
  if (raw.status !== undefined) {
    if (!isTaskStatus(raw.status)) return { ok: false, message: "Etapa inválida." };
    changes.status = raw.status;
  }
  if (raw.assigneeEmail !== undefined) {
    if (typeof raw.assigneeEmail !== "string") return { ok: false, message: "Responsável inválido." };
    changes.assigneeEmail = normalizeEmail(raw.assigneeEmail);
  }
  if (raw.ticketId !== undefined) {
    if (raw.ticketId !== null && (typeof raw.ticketId !== "number" || !Number.isInteger(raw.ticketId) || raw.ticketId <= 0)) return { ok: false, message: "Chamado inválido." };
    changes.ticketId = raw.ticketId;
  }
  if (raw.hiddenFromRequester !== undefined) {
    if (typeof raw.hiddenFromRequester !== "boolean") return { ok: false, message: "Pedido inválido." };
    changes.hiddenFromRequester = raw.hiddenFromRequester;
  }
  const start = parseDate(raw.startDate, "Data de início");
  if (!start.ok) return start;
  const due = parseDate(raw.dueDate, "Data de entrega");
  if (!due.ok) return due;
  if (start.value !== undefined) changes.startDate = start.value;
  if (due.value !== undefined) changes.dueDate = due.value;
  if (changes.startDate && changes.dueDate && changes.startDate > changes.dueDate) return { ok: false, message: "O início vem depois da entrega." };
  return { ok: true, value: changes };
}

export function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 64;
}
