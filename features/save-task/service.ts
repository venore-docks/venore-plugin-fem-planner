import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, TaskStatus } from "../../contracts/types";
import { planPermissions } from "../../shared/access";
import { recordTicketEvent, ticketInfosFor } from "../../shared/colabora-bridge";
import { FORBIDDEN, findAssignable, joinOnChange, loadAccessiblePlan, type AccessiblePlan } from "../../shared/plan-access";
import { taskChangeNotices, type TaskSnapshot } from "../../shared/notices";
import { NOTICE_BASE, managersOf, sendNotices } from "../../shared/notify";
import { countOpenTasksOfPlan, deleteTask, findTask, insertTask, updateTask, type TaskPatch, type TaskRow } from "../../shared/plan-store";
import { isTaskStatus } from "../../shared/tasks";
import { taskChangeEvents, taskRemovedEvent } from "../../shared/ticket-events";
import { taskCan } from "../../shared/view";

// Criar, mudar e apagar tarefas. Toda mudança confere o papel de quem age (shared/access.ts): dono e gestor mexem em
// qualquer tarefa; o membro, nas dele (e na etapa de qualquer uma); o convidado, na etapa e na descrição da tarefa dele.
// Quem recebe tarefa sem participar NÃO vira participante: fica convidado de tarefa.

/** Campos de uma mudança, já validados no handler. `assigneeEmail` "" = sem responsável. */
export type TaskChanges = {
  title?: string;
  /** "" = sem descrição. */
  description?: string;
  status?: TaskStatus;
  assigneeEmail?: string;
  startDate?: string | null;
  dueDate?: string | null;
  /** Chamado ligado à tarefa (id); null = desligar. Só liga quem pode abrir o chamado. */
  ticketId?: number | null;
  /** "Ocultar do solicitante" (só planner de chamado; dono e gestores). */
  hiddenFromRequester?: boolean;
};

/** O estado anterior dos campos mudados, para "Desfazer". */
export type TaskUndo = { taskId: string; changes: TaskChanges };

const TASK_NOT_FOUND = { success: false as const, error: { code: "NOT_FOUND", message: "Tarefa não encontrada." } };
const NOT_ASSIGNABLE = { success: false as const, error: { code: "VALIDATION", message: "Não achamos essa pessoa no portal." } };

async function resolveAssignee(target: AccessiblePlan, email: string | undefined): Promise<Person | null | undefined | false> {
  if (email === undefined) return undefined;
  if (email === "") return null;
  return (await findAssignable(target, email)) ?? false;
}

export async function addTask(
  viewer: Person,
  input: { planId: string; title: string; assigneeEmail?: string; dueDate?: string | null; ticketId?: number },
): Promise<OperationResult<{ taskId: string }>> {
  const target = await loadAccessiblePlan(input.planId, viewer);
  if (!target.success) return target;
  if (!planPermissions(target.data.role, target.data.plan.ticketId !== null).addTask) return FORBIDDEN("Você vê só as suas tarefas neste planner e não pode criar outras.");
  const assignee = await resolveAssignee(target.data, input.assigneeEmail);
  if (assignee === false) return NOT_ASSIGNABLE;
  // Tarefa que já nasce ligada a um chamado ("Nova tarefa em um planner meu", dentro do chamado): só quem pode abrir o
  // chamado, lido em nome de quem age, como ao ligar uma tarefa que já existe. No planner do próprio chamado não há
  // vínculo a guardar (a tarefa já é dele).
  const linkTo = input.ticketId !== undefined && input.ticketId !== target.data.plan.ticketId ? input.ticketId : null;
  const linkedInfo = linkTo === null ? null : (await ticketInfosFor([linkTo])).get(linkTo);
  if (linkTo !== null && !linkedInfo) return FORBIDDEN("Você só pode ligar um chamado que você pode abrir.");
  await joinOnChange(target.data, viewer);
  // Sem entrega escolhida, vale o prazo do chamado (o do planner, ou o chamado ligado). null = sem entrega, de propósito.
  const ticketDeadline = linkedInfo?.deadline ?? target.data.context?.info?.deadline ?? null;
  const dueDate = linkTo !== null ? (input.dueDate === undefined ? ticketDeadline : input.dueDate) : (input.dueDate ?? ticketDeadline);
  const task = await insertTask({ planId: input.planId, title: input.title, assignee: assignee ?? null, dueDate, createdByEmail: viewer.email, ticketId: linkTo });
  if (linkTo !== null) {
    const events = taskChangeEvents({ title: task.title, planTicketId: target.data.plan.ticketId, before: { ticketId: null, status: "todo" }, after: { ticketId: linkTo, status: "todo" } });
    for (const event of events) await recordTicketEvent(event.ticketId, event.text);
  }
  if (task.assigneeEmail) {
    await sendNotices(taskChangeNotices({ actor: viewer, base: NOTICE_BASE, planId: task.planId, taskId: task.id, before: null, after: snapshotOf(task), managers: [], planCompleted: false }), viewer.email);
  }
  return { success: true, data: { taskId: task.id } };
}

function snapshotOf(task: TaskRow): TaskSnapshot {
  return { title: task.title, status: isTaskStatus(task.status) ? task.status : "todo", assigneeEmail: task.assigneeEmail, dueDate: task.dueDate, description: task.description };
}

function undoOf(task: TaskRow, changes: TaskChanges): TaskChanges {
  const undo: TaskChanges = {};
  if (changes.title !== undefined) undo.title = task.title;
  if (changes.description !== undefined) undo.description = task.description ?? "";
  if (changes.status !== undefined) undo.status = isTaskStatus(task.status) ? task.status : "todo";
  if (changes.assigneeEmail !== undefined) undo.assigneeEmail = task.assigneeEmail ?? "";
  if (changes.startDate !== undefined) undo.startDate = task.startDate;
  if (changes.dueDate !== undefined) undo.dueDate = task.dueDate;
  if (changes.ticketId !== undefined) undo.ticketId = task.ticketId;
  if (changes.hiddenFromRequester !== undefined) undo.hiddenFromRequester = task.hiddenFromRequester;
  return undo;
}

export async function changeTask(viewer: Person, taskId: string, changes: TaskChanges): Promise<OperationResult<TaskUndo>> {
  const task = await findTask(taskId);
  if (!task) return TASK_NOT_FOUND;
  const target = await loadAccessiblePlan(task.planId, viewer);
  if (!target.success) return TASK_NOT_FOUND;
  const can = taskCan(task, target.data.role, viewer.email);
  // Tarefa que a pessoa não vê (convidado olhando a de outro) responde igual a "não existe".
  if (!can.view) return TASK_NOT_FOUND;
  if (changes.status !== undefined && !can.advance) return FORBIDDEN("Você não pode mudar a etapa desta tarefa.");
  if (changes.description !== undefined && !can.describe) return FORBIDDEN("Você só edita as tarefas que criou ou que estão com você.");
  const editsFields =
    changes.title !== undefined || changes.assigneeEmail !== undefined || changes.startDate !== undefined || changes.dueDate !== undefined || changes.ticketId !== undefined;
  if (editsFields && !can.edit) {
    return FORBIDDEN(target.data.role === "guest" ? "Nesta tarefa você pode mudar a etapa e a descrição." : "Você só edita as tarefas que criou ou que estão com você.");
  }
  if (changes.hiddenFromRequester !== undefined && !planPermissions(target.data.role, target.data.plan.ticketId !== null).requesterView) {
    return FORBIDDEN("Só os gestores do planner de um chamado escolhem o que o solicitante vê.");
  }
  const assignee = await resolveAssignee(target.data, changes.assigneeEmail);
  if (assignee === false) return NOT_ASSIGNABLE;
  // Ligar a um chamado: só quem pode abri-lo no Colabora (lido em nome de quem age). O planner nunca amplia o acesso.
  // Sem entrega na tarefa, entra o prazo do chamado. Desligar (null) não precisa de acesso ao chamado.
  const applied: TaskChanges = { ...changes };
  if (typeof changes.ticketId === "number" && changes.ticketId !== task.ticketId) {
    const info = (await ticketInfosFor([changes.ticketId])).get(changes.ticketId);
    if (!info) return FORBIDDEN("Você só pode ligar um chamado que você pode abrir.");
    if (applied.dueDate === undefined && task.dueDate === null && info.deadline) applied.dueDate = info.deadline;
  }
  await joinOnChange(target.data, viewer);
  const patch: TaskPatch = {
    title: changes.title,
    description: changes.description === undefined ? undefined : changes.description || null,
    status: changes.status,
    assignee,
    startDate: changes.startDate,
    dueDate: applied.dueDate,
    ticketId: changes.ticketId,
    hiddenFromRequester: changes.hiddenFromRequester,
  };
  await updateTask(task.id, task.planId, patch);
  // Histórico do chamado: tarefa ligada, desligada, concluída ou reaberta.
  const statusBefore = isTaskStatus(task.status) ? task.status : "todo";
  const events = taskChangeEvents({
    title: changes.title ?? task.title,
    planTicketId: target.data.plan.ticketId,
    before: { ticketId: task.ticketId, status: statusBefore },
    after: { ticketId: changes.ticketId === undefined ? task.ticketId : changes.ticketId, status: changes.status ?? statusBefore },
  });
  for (const event of events) await recordTicketEvent(event.ticketId, event.text);
  // Avisos no site: quem recebeu a tarefa, quem teve a tarefa alterada por outra pessoa e, na conclusão, os gestores.
  const before = snapshotOf(task);
  const after: TaskSnapshot = {
    title: changes.title ?? task.title,
    status: changes.status ?? before.status,
    assigneeEmail: assignee === undefined ? task.assigneeEmail : (assignee?.email ?? null),
    dueDate: applied.dueDate === undefined ? task.dueDate : applied.dueDate,
    description: patch.description === undefined ? task.description : patch.description,
  };
  const concluded = after.status === "done" && before.status !== "done";
  const managers = concluded ? await managersOf(target.data.plan, target.data.members) : [];
  const planCompleted = concluded && target.data.plan.ticketId !== null && (await countOpenTasksOfPlan(task.planId)) === 0;
  await sendNotices(taskChangeNotices({ actor: viewer, base: NOTICE_BASE, planId: task.planId, taskId: task.id, before, after, managers, planCompleted }), viewer.email);
  return { success: true, data: { taskId: task.id, changes: undoOf(task, applied) } };
}

export async function removeTask(viewer: Person, taskId: string): Promise<OperationResult<{ planId: string }>> {
  const task = await findTask(taskId);
  if (!task) return TASK_NOT_FOUND;
  const target = await loadAccessiblePlan(task.planId, viewer);
  if (!target.success) return TASK_NOT_FOUND;
  const can = taskCan(task, target.data.role, viewer.email);
  if (!can.view) return TASK_NOT_FOUND;
  if (!can.remove) return FORBIDDEN("Só o dono, um gestor ou quem criou a tarefa pode excluí-la.");
  await joinOnChange(target.data, viewer);
  await deleteTask(task.id);
  // Excluir uma tarefa ligada a um chamado desfaz o vínculo: o Histórico do chamado registra.
  if (task.ticketId !== null) await recordTicketEvent(task.ticketId, taskRemovedEvent(task.title));
  return { success: true, data: { planId: task.planId } };
}
