import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../../contracts/types";
import { planPermissions } from "../../shared/access";
import { FORBIDDEN, loadAccessiblePlan } from "../../shared/plan-access";
import { recordTicketEvent } from "../../shared/colabora-bridge";
import { deletePlan } from "../../shared/plan-store";
import { PLAN_DELETED } from "../../shared/ticket-events";

// Apagar um planner: só o dono (quem criou ou recebeu a posse). Não tem volta: a tela pede um segundo clique. O chamado
// fica sem planner e pode ganhar um novo.
export async function removePlan(viewer: Person, planId: string): Promise<OperationResult<{ ticketId: number | null }>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  if (!planPermissions(target.data.role, target.data.plan.ticketId !== null).deletePlan) return FORBIDDEN("Só o dono exclui o planner.");
  await deletePlan(target.data.plan.id);
  await recordTicketEvent(target.data.plan.ticketId, PLAN_DELETED);
  return { success: true, data: { ticketId: target.data.plan.ticketId } };
}
