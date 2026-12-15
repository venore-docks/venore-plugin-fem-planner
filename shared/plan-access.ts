import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { findUserByEmail } from "@venore/plugin-sdk/auth";
import type { Member, Person, TicketContext } from "../contracts/types";
import { planRole, type PlanRole } from "./access";
import { ticketContextFor } from "./colabora-bridge";
import { addMember, findPlan, hasTaskOf, listMembers, type PlanRow } from "./plan-store";
import { normalizeEmail } from "./tasks";

export type AccessiblePlan = { plan: PlanRow; members: Member[]; context: TicketContext | null; role: Exclude<PlanRole, "none"> };

const NOT_FOUND = { success: false as const, error: { code: "NOT_FOUND", message: "Planner não encontrado." } };

export const FORBIDDEN = (message: string) => ({ success: false as const, error: { code: "FORBIDDEN", message } });

// Carrega o plano com o papel de quem está vendo (shared/access.ts). Sem papel responde igual a "não existe". Num
// planner de chamado o Colabora é consultado SEMPRE (em nome da pessoa): é ele quem diz se ela é da equipe do chamado
// agora, e a linha em plan_members não vale sozinha.
export async function loadAccessiblePlan(planId: string, viewer: Person): Promise<OperationResult<AccessiblePlan>> {
  const plan = await findPlan(planId);
  if (!plan) return NOT_FOUND;
  const members = await listMembers(plan.id);
  const storedRole = members.find((member) => member.email === viewer.email)?.role ?? null;
  const hasTicket = plan.ticketId !== null;
  const context = plan.ticketId !== null ? await ticketContextFor(plan.ticketId) : null;
  const ticketStaff = context !== null;
  // Só lê as tarefas da pessoa quando é isso que decide (ela não tem papel pelo plano nem pelo chamado).
  const needsTask = hasTicket ? !ticketStaff : storedRole === null;
  const hasAssignedTask = needsTask ? await hasTaskOf(plan.id, viewer.email) : false;
  const role = planRole({ storedRole, hasTicket, ticketStaff, hasAssignedTask });
  if (role === "none") return NOT_FOUND;
  return { success: true, data: { plan, members, context, role } };
}

/**
 * Antes de uma mudança num planner de chamado: quem é da equipe do chamado e ainda não tem linha em plan_members ganha
 * uma (como membro), para o planner aparecer na área do Planner dela. O papel segue vindo do chamado.
 */
export async function joinOnChange(target: AccessiblePlan, viewer: Person): Promise<void> {
  if (target.plan.ticketId === null || target.context === null) return;
  if (!target.members.some((member) => member.email === viewer.email)) await addMember(target.plan.id, viewer);
}

/**
 * A pessoa escolhida para uma tarefa: participante, equipe do chamado ou qualquer conta aprovada do portal. Quem não
 * participa NÃO vira participante: fica convidada de tarefa e vê só as tarefas dela.
 */
export async function findAssignable(target: AccessiblePlan, email: string): Promise<Person | null> {
  const known = target.members.find((person) => person.email === email) ?? target.context?.people.find((person) => person.email === email);
  if (known) return { email: known.email, name: known.name };
  const user = await findUserByEmail({ email });
  if (!user.success || user.data.status !== "approved") return null;
  return { email: normalizeEmail(user.data.email), name: user.data.name?.trim() || user.data.email };
}
