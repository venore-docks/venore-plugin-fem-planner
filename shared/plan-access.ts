import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, TicketContext } from "../contracts/types";
import { planAccess, type PlanAccess } from "./access";
import { ticketContextFor } from "./colabora-bridge";
import { addMember, findPlan, listMembers, type PlanRow } from "./plan-store";

export type AccessiblePlan = { plan: PlanRow; members: Person[]; context: TicketContext | null; access: Exclude<PlanAccess, "none"> };

const NOT_FOUND = { success: false as const, error: { code: "NOT_FOUND", message: "Planner não encontrado." } };

// Carrega o plano se a pessoa pode vê-lo (ver shared/access.ts). Sem acesso responde igual a "não existe".
// O Colabora só é consultado quando a pessoa não participa e o plano é de chamado.
export async function loadAccessiblePlan(planId: string, viewer: Person): Promise<OperationResult<AccessiblePlan>> {
  const plan = await findPlan(planId);
  if (!plan) return NOT_FOUND;
  const members = await listMembers(plan.id);
  const isMember = members.some((member) => member.email === viewer.email);
  const context = plan.ticketId !== null ? await ticketContextFor(plan.ticketId) : null;
  const access = planAccess({ memberEmails: members.map((member) => member.email), viewerEmail: viewer.email, hasTicket: plan.ticketId !== null, ticketStaff: isMember ? false : context !== null });
  if (access === "none") return NOT_FOUND;
  return { success: true, data: { plan, members, context, access } };
}

/** Antes de uma mudança: quem é da equipe do chamado e ainda não participa passa a participar. */
export async function joinOnChange(target: AccessiblePlan, viewer: Person): Promise<void> {
  if (target.access === "ticket-staff") await addMember(target.plan.id, viewer);
}

/** A pessoa escolhida para uma tarefa precisa ser participante ou da equipe do chamado. */
export function findAssignable(target: AccessiblePlan, email: string): Person | null {
  return target.members.find((person) => person.email === email) ?? target.context?.people.find((person) => person.email === email) ?? null;
}
