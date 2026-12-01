import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, TaskStatus } from "../../contracts/types";
import { findAssignable, joinOnChange, loadAccessiblePlan, type AccessiblePlan } from "../../shared/plan-access";
import { addMember, deleteTask, findTask, insertTask, updateTask, type TaskPatch, type TaskRow } from "../../shared/plan-store";
import { isTaskStatus } from "../../shared/tasks";

// Criar, mudar e apagar tarefas. Toda mudança: a pessoa precisa ver o plano (shared/access.ts); quem é da equipe do
// chamado passa a participar; quem recebe tarefa também.

/** Campos de uma mudança, já validados no handler. `assigneeEmail` "" = sem responsável. */
export type TaskChanges = {
  title?: string;
  /** "" = sem descrição. */
  description?: string;
  status?: TaskStatus;
  assigneeEmail?: string;
  startDate?: string | null;
  dueDate?: string | null;
};

/** O estado anterior dos campos mudados, para "Desfazer". */
export type TaskUndo = { taskId: string; changes: TaskChanges };

const TASK_NOT_FOUND = { success: false as const, error: { code: "NOT_FOUND", message: "Tarefa não encontrada." } };
const NOT_ASSIGNABLE = { success: false as const, error: { code: "VALIDATION", message: "Essa pessoa não participa do planner. Adicione-a antes." } };

function resolveAssignee(target: AccessiblePlan, email: string | undefined): Person | null | undefined | false {
  if (email === undefined) return undefined;
  if (email === "") return null;
  return findAssignable(target, email) ?? false;
}

export async function addTask(viewer: Person, input: { planId: string; title: string; assigneeEmail?: string; dueDate?: string | null }): Promise<OperationResult<{ taskId: string }>> {
  const target = await loadAccessiblePlan(input.planId, viewer);
  if (!target.success) return target;
  const assignee = resolveAssignee(target.data, input.assigneeEmail);
  if (assignee === false) return NOT_ASSIGNABLE;
  await joinOnChange(target.data, viewer);
  const task = await insertTask({ planId: input.planId, title: input.title, assignee: assignee ?? null, dueDate: input.dueDate ?? null });
  if (assignee) await addMember(input.planId, assignee);
  return { success: true, data: { taskId: task.id } };
}

function undoOf(task: TaskRow, changes: TaskChanges): TaskChanges {
  const undo: TaskChanges = {};
  if (changes.title !== undefined) undo.title = task.title;
  if (changes.description !== undefined) undo.description = task.description ?? "";
  if (changes.status !== undefined) undo.status = isTaskStatus(task.status) ? task.status : "todo";
  if (changes.assigneeEmail !== undefined) undo.assigneeEmail = task.assigneeEmail ?? "";
  if (changes.startDate !== undefined) undo.startDate = task.startDate;
  if (changes.dueDate !== undefined) undo.dueDate = task.dueDate;
  return undo;
}

export async function changeTask(viewer: Person, taskId: string, changes: TaskChanges): Promise<OperationResult<TaskUndo>> {
  const task = await findTask(taskId);
  if (!task) return TASK_NOT_FOUND;
  const target = await loadAccessiblePlan(task.planId, viewer);
  if (!target.success) return TASK_NOT_FOUND;
  const assignee = resolveAssignee(target.data, changes.assigneeEmail);
  if (assignee === false) return NOT_ASSIGNABLE;
  await joinOnChange(target.data, viewer);
  const patch: TaskPatch = {
    title: changes.title,
    description: changes.description === undefined ? undefined : changes.description || null,
    status: changes.status,
    assignee,
    startDate: changes.startDate,
    dueDate: changes.dueDate,
  };
  await updateTask(task.id, task.planId, patch);
  if (assignee) await addMember(task.planId, assignee);
  return { success: true, data: { taskId: task.id, changes: undoOf(task, changes) } };
}

export async function removeTask(viewer: Person, taskId: string): Promise<OperationResult<{ planId: string }>> {
  const task = await findTask(taskId);
  if (!task) return TASK_NOT_FOUND;
  const target = await loadAccessiblePlan(task.planId, viewer);
  if (!target.success) return TASK_NOT_FOUND;
  await joinOnChange(target.data, viewer);
  await deleteTask(task.id);
  return { success: true, data: { planId: task.planId } };
}
