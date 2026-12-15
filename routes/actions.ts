"use server";

import { setRequesterVisibilityHandler } from "../features/requester-view/handler";
import { createPlanHandler } from "../features/create-plan/handler";
import { deletePlanHandler } from "../features/delete-plan/handler";
import { addPlanMemberHandler, changeMemberRoleHandler, giveOwnershipHandler, removePlanMemberHandler, searchPeopleHandler, searchTicketsHandler } from "../features/people/handler";
import { addTaskHandler, changeTaskHandler, removeTaskHandler } from "../features/save-task/handler";
import type { TaskChanges, TaskUndo } from "../features/save-task/service";
import type { Person, StoredRole, TicketHit } from "../contracts/types";

// Ações das telas do Planner (todas as molduras: Colabora no portal e no app, e a tela própria /planner). Toda regra e
// autorização ficam no handler; aqui só o formato para o navegador. A tela chama router.refresh() depois.
export type PlannerActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function toResult<T>(result: { success: true; data: T } | { success: false; error: { message: string } }): PlannerActionResult<T> {
  return result.success ? { ok: true, data: result.data } : { ok: false, error: result.error.message };
}

export async function createPlanAction(input: { title?: string; ticketId?: number }): Promise<PlannerActionResult<{ planId: string; created: boolean }>> {
  return toResult(await createPlanHandler(input));
}

export async function deletePlanAction(input: { planId: string }): Promise<PlannerActionResult<{ ticketId: number | null }>> {
  return toResult(await deletePlanHandler(input));
}

export async function addTaskAction(input: {
  planId: string;
  title: string;
  assigneeEmail?: string;
  dueDate?: string | null;
  ticketId?: number;
}): Promise<PlannerActionResult<{ taskId: string }>> {
  return toResult(await addTaskHandler(input));
}

export async function changeTaskAction(input: { taskId: string; changes: TaskChanges }): Promise<PlannerActionResult<TaskUndo>> {
  return toResult(await changeTaskHandler(input));
}

export async function removeTaskAction(input: { taskId: string }): Promise<PlannerActionResult<{ planId: string }>> {
  return toResult(await removeTaskHandler(input));
}

export async function searchPeopleAction(input: { query: string }): Promise<PlannerActionResult<Person[]>> {
  return toResult(await searchPeopleHandler(input));
}

export async function addPlanMemberAction(input: { planId: string; email: string }): Promise<PlannerActionResult<Person>> {
  return toResult(await addPlanMemberHandler(input));
}

export async function removePlanMemberAction(input: { planId: string; email: string }): Promise<PlannerActionResult<Person>> {
  return toResult(await removePlanMemberHandler(input));
}

export async function changeMemberRoleAction(input: { planId: string; email: string; role: "manager" | "member" }): Promise<PlannerActionResult<{ previous: StoredRole }>> {
  return toResult(await changeMemberRoleHandler(input));
}

export async function giveOwnershipAction(input: { planId: string; email: string }): Promise<PlannerActionResult<Person>> {
  return toResult(await giveOwnershipHandler(input));
}

export async function searchTicketsAction(input: { term: string }): Promise<PlannerActionResult<TicketHit[]>> {
  return toResult(await searchTicketsHandler(input));
}

export async function setRequesterVisibilityAction(input: { planId: string; shown: boolean }): Promise<PlannerActionResult<{ previous: boolean }>> {
  return toResult(await setRequesterVisibilityHandler(input));
}
