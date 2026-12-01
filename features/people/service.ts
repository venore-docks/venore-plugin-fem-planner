import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { searchUsers } from "@venore/plugin-sdk/auth";
import type { Person } from "../../contracts/types";
import { joinOnChange, loadAccessiblePlan } from "../../shared/plan-access";
import { addMember } from "../../shared/plan-store";
import { normalizeEmail } from "../../shared/tasks";

// Pessoas do portal que podem entrar num plano: contas aprovadas, procuradas por nome ou e-mail.
export async function searchPeople(query: string): Promise<OperationResult<Person[]>> {
  const result = await searchUsers({ search: query, status: "approved", limit: 8 });
  if (!result.success) return result;
  return { success: true, data: result.data.entries.map((user) => ({ email: normalizeEmail(user.email), name: user.name?.trim() || user.email })) };
}

export async function addPlanMember(viewer: Person, planId: string, email: string): Promise<OperationResult<Person>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  // A pessoa precisa existir no portal (o e-mail vem do navegador): busca pelo e-mail exato.
  const found = await searchPeople(email);
  if (!found.success) return found;
  const person = found.data.find((candidate) => candidate.email === email);
  if (!person) return { success: false, error: { code: "NOT_FOUND", message: "Não achamos essa pessoa no portal." } };
  await joinOnChange(target.data, viewer);
  await addMember(planId, person);
  return { success: true, data: person };
}
