import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../../contracts/types";
import { planPermissions } from "../../shared/access";
import { recordTicketEvent, ticketInfosFor } from "../../shared/colabora-bridge";
import { FORBIDDEN, loadAccessiblePlan } from "../../shared/plan-access";
import { findPlanByTicket, listTasks, updatePlan } from "../../shared/plan-store";
import { requesterPlanOf, type RequesterPlan } from "../../shared/requester-plan";
import { requesterVisibilityEvent } from "../../shared/ticket-events";

// "Mostrar ao solicitante": liga ou desliga o plano de atendimento na tela do solicitante. Só dono e gestores de um
// planner de chamado. A mudança fica registrada no Histórico do chamado. O solicitante não é avisado de nada.
export async function setRequesterVisibility(viewer: Person, planId: string, shown: boolean): Promise<OperationResult<{ previous: boolean }>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  const { plan, role } = target.data;
  if (!planPermissions(role, plan.ticketId !== null).requesterView) return FORBIDDEN("Só os gestores do planner de um chamado escolhem o que o solicitante vê.");
  if (plan.showToRequester === shown) return { success: true, data: { previous: shown } };
  await updatePlan(plan.id, { showToRequester: shown });
  await recordTicketEvent(plan.ticketId, requesterVisibilityEvent(shown));
  return { success: true, data: { previous: plan.showToRequester } };
}

// O plano de atendimento de um chamado, para quem pode abrir esse chamado no Colabora (conferido aqui, em nome de
// quem vê, mesmo com o Colabora já tendo conferido na tela dele). null = nada a mostrar (sem planner, chave desligada
// ou sem acesso): as três respostas são iguais de propósito.
export async function getRequesterPlan(ticketId: number): Promise<RequesterPlan | null> {
  if (!(await ticketInfosFor([ticketId])).has(ticketId)) return null;
  const plan = await findPlanByTicket(ticketId);
  if (!plan || !plan.showToRequester) return null;
  return requesterPlanOf(plan, await listTasks(plan.id));
}
