import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { cleanTitle } from "../../shared/tasks";
import { getViewer } from "../../shared/viewer";
import { addTask, changeTask, removeTask, type TaskUndo } from "./service";
import { isId, parseTaskChanges } from "./validation";

const INVALID = (message: string) => ({ success: false as const, error: { code: "VALIDATION", message } });

export async function addTaskHandler(input: {
  planId?: unknown;
  title?: unknown;
  assigneeEmail?: unknown;
  dueDate?: unknown;
  ticketId?: unknown;
}): Promise<OperationResult<{ taskId: string }>> {
  if (!isId(input.planId)) return INVALID("Planner inválido.");
  const title = cleanTitle(input.title);
  if (!title) return INVALID("Escreva o nome da tarefa.");
  const parsed = parseTaskChanges({ assigneeEmail: input.assigneeEmail, dueDate: input.dueDate, ticketId: input.ticketId });
  if (!parsed.ok) return INVALID(parsed.message);
  const ticketId = parsed.value.ticketId ?? undefined;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return addTask(viewer.data, { planId: input.planId, title, assigneeEmail: parsed.value.assigneeEmail, dueDate: parsed.value.dueDate, ticketId });
}

export async function changeTaskHandler(input: { taskId?: unknown; changes?: unknown }): Promise<OperationResult<TaskUndo>> {
  if (!isId(input.taskId)) return INVALID("Tarefa inválida.");
  if (typeof input.changes !== "object" || input.changes === null) return INVALID("Nada para mudar.");
  const parsed = parseTaskChanges(input.changes as Record<string, unknown>);
  if (!parsed.ok) return INVALID(parsed.message);
  if (Object.keys(parsed.value).length === 0) return INVALID("Nada para mudar.");
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return changeTask(viewer.data, input.taskId, parsed.value);
}

export async function removeTaskHandler(input: { taskId?: unknown }): Promise<OperationResult<{ planId: string }>> {
  if (!isId(input.taskId)) return INVALID("Tarefa inválida.");
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return removeTask(viewer.data, input.taskId);
}
