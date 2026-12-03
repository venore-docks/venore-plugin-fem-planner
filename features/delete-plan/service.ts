import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../../contracts/types";
import { loadAccessiblePlan } from "../../shared/plan-access";
import { deletePlan } from "../../shared/plan-store";

// Apagar um planner: quem pode mexer nele (participante, ou equipe do chamado num planner de chamado) pode apagá-lo,
// como já pode apagar cada tarefa. Não tem volta: a tela pede um segundo clique. O chamado fica sem planner e pode
// ganhar um novo.
export async function removePlan(viewer: Person, planId: string): Promise<OperationResult<{ ticketId: number | null }>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  await deletePlan(target.data.plan.id);
  return { success: true, data: { ticketId: target.data.plan.ticketId } };
}
