import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, StoredRole, TicketHit } from "../../contracts/types";
import { searchTicketsFor } from "../../shared/colabora-bridge";
import { normalizeEmail } from "../../shared/tasks";
import { getViewer } from "../../shared/viewer";
import { isId } from "../save-task/validation";
import { addPlanMember, changeMemberRole, giveOwnership, removePlanMember, searchPeople } from "./service";

const INVALID = { success: false as const, error: { code: "VALIDATION", message: "Escolha uma pessoa da lista." } };

function personInput(input: { planId?: unknown; email?: unknown }): { planId: string; email: string } | null {
  if (!isId(input.planId) || typeof input.email !== "string" || !input.email.includes("@") || input.email.length > 320) return null;
  return { planId: input.planId, email: normalizeEmail(input.email) };
}

export async function searchPeopleHandler(input: { query?: unknown }): Promise<OperationResult<Person[]>> {
  const query = typeof input.query === "string" ? input.query.trim().slice(0, 80) : "";
  if (query.length < 2) return { success: true, data: [] };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return searchPeople(query);
}

// Busca do campo "Chamado" da tarefa: só o que quem está logado pode abrir no Colabora (é ele quem responde).
export async function searchTicketsHandler(input: { term?: unknown }): Promise<OperationResult<TicketHit[]>> {
  const term = typeof input.term === "string" ? input.term.trim().slice(0, 80) : "";
  if (term.length < 2) return { success: true, data: [] };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return { success: true, data: await searchTicketsFor(term) };
}

export async function addPlanMemberHandler(input: { planId?: unknown; email?: unknown }): Promise<OperationResult<Person>> {
  const parsed = personInput(input);
  if (!parsed) return INVALID;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return addPlanMember(viewer.data, parsed.planId, parsed.email);
}

export async function removePlanMemberHandler(input: { planId?: unknown; email?: unknown }): Promise<OperationResult<Person>> {
  const parsed = personInput(input);
  if (!parsed) return INVALID;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return removePlanMember(viewer.data, parsed.planId, parsed.email);
}

export async function changeMemberRoleHandler(input: { planId?: unknown; email?: unknown; role?: unknown }): Promise<OperationResult<{ previous: StoredRole }>> {
  const parsed = personInput(input);
  if (!parsed) return INVALID;
  if (input.role !== "manager" && input.role !== "member") return { success: false, error: { code: "VALIDATION", message: "Papel inválido." } };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return changeMemberRole(viewer.data, parsed.planId, parsed.email, input.role);
}

export async function giveOwnershipHandler(input: { planId?: unknown; email?: unknown }): Promise<OperationResult<Person>> {
  const parsed = personInput(input);
  if (!parsed) return INVALID;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return giveOwnership(viewer.data, parsed.planId, parsed.email);
}
