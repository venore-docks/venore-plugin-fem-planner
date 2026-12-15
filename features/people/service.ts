import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { searchUsers } from "@venore/plugin-sdk/auth";
import type { Person, StoredRole } from "../../contracts/types";
import { canRemoveMember, planPermissions } from "../../shared/access";
import { FORBIDDEN, loadAccessiblePlan, type AccessiblePlan } from "../../shared/plan-access";
import { memberNotice } from "../../shared/notices";
import { NOTICE_BASE, sendNotices } from "../../shared/notify";
import { addMember, removeMember, setMemberRole, transferOwnership } from "../../shared/plan-store";
import { normalizeEmail } from "../../shared/tasks";

// As pessoas de um planner AVULSO: convidar, tirar, mudar o papel e passar a posse. Num planner de chamado as pessoas
// e os papéis vêm do chamado (Colabora) e nada daqui se aplica.

const NOT_MEMBER = { success: false as const, error: { code: "NOT_FOUND", message: "Essa pessoa não participa do planner." } };

// Pessoas do portal: contas aprovadas, procuradas por nome ou e-mail.
export async function searchPeople(query: string): Promise<OperationResult<Person[]>> {
  const result = await searchUsers({ search: query, status: "approved", limit: 8 });
  if (!result.success) return result;
  return { success: true, data: result.data.entries.map((user) => ({ email: normalizeEmail(user.email), name: user.name?.trim() || user.email })) };
}

function permissionsOf(target: AccessiblePlan) {
  return planPermissions(target.role, target.plan.ticketId !== null);
}

// Aviso no site para quem entrou ou mudou de papel. Só planner avulso chega aqui: o nome dele não é dado de chamado.
async function notifyMember(actor: Person, target: AccessiblePlan, to: string, role: StoredRole, added: boolean): Promise<void> {
  await sendNotices([memberNotice({ actor, base: NOTICE_BASE, planId: target.plan.id, planTitle: target.plan.title, to, role, added })], actor.email);
}

export async function addPlanMember(viewer: Person, planId: string, email: string): Promise<OperationResult<Person>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  if (!permissionsOf(target.data).managePeople) {
    return FORBIDDEN(target.data.plan.ticketId !== null ? "Num planner de chamado as pessoas vêm do chamado." : "Só o dono e os gestores convidam pessoas.");
  }
  // A pessoa precisa existir no portal (o e-mail vem do navegador): busca pelo e-mail exato.
  const found = await searchPeople(email);
  if (!found.success) return found;
  const person = found.data.find((candidate) => candidate.email === email);
  if (!person) return { success: false, error: { code: "NOT_FOUND", message: "Não achamos essa pessoa no portal." } };
  const already = target.data.members.some((member) => member.email === person.email);
  await addMember(planId, person);
  if (!already) await notifyMember(viewer, target.data, person.email, "member", true);
  return { success: true, data: person };
}

// Tirar uma pessoa. As tarefas que estão com ela continuam com ela: passa a ser convidada dessas tarefas.
export async function removePlanMember(viewer: Person, planId: string, email: string): Promise<OperationResult<Person>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  const member = target.data.members.find((candidate) => candidate.email === email);
  if (!member) return NOT_MEMBER;
  if (!permissionsOf(target.data).managePeople || !canRemoveMember(target.data.role, member.role)) {
    return FORBIDDEN(member.role === "owner" ? "O dono não sai do planner. Passe a posse antes." : "Você não pode tirar essa pessoa do planner.");
  }
  await removeMember(planId, email);
  return { success: true, data: { email: member.email, name: member.name } };
}

// Membro ↔ gestor. Só o dono. A posse muda por `giveOwnership`.
export async function changeMemberRole(viewer: Person, planId: string, email: string, role: Exclude<StoredRole, "owner">): Promise<OperationResult<{ previous: StoredRole }>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  if (!permissionsOf(target.data).manageRoles) return FORBIDDEN("Só o dono muda os papéis.");
  const member = target.data.members.find((candidate) => candidate.email === email);
  if (!member) return NOT_MEMBER;
  if (member.role === "owner") return FORBIDDEN("Para mudar o dono, passe a posse a outra pessoa.");
  await setMemberRole(planId, email, role);
  if (member.role !== role) await notifyMember(viewer, target.data, email, role, false);
  return { success: true, data: { previous: member.role } };
}

// Passar a posse (saída do setor ou da FEM): a pessoa escolhida, que já participa, vira dona; quem passa fica gestor.
export async function giveOwnership(viewer: Person, planId: string, email: string): Promise<OperationResult<Person>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  if (!permissionsOf(target.data).manageRoles) return FORBIDDEN("Só o dono passa a posse do planner.");
  const member = target.data.members.find((candidate) => candidate.email === email);
  if (!member) return NOT_MEMBER;
  if (member.email === viewer.email) return { success: false, error: { code: "VALIDATION", message: "Você já é o dono." } };
  await transferOwnership(planId, viewer.email, member.email);
  await notifyMember(viewer, target.data, member.email, "owner", false);
  return { success: true, data: { email: member.email, name: member.name } };
}
