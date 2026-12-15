import "server-only";
import { cache } from "react";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, PlanDetail, TicketContext } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { loadAccessiblePlan } from "../../shared/plan-access";
import { findPlanByTicket, listMembers, listTasks, updatePlan } from "../../shared/plan-store";
import { ticketChanged, toPlanDetail } from "../../shared/view";

// Um plano, para quem tem papel nele (shared/access.ts). O convidado de tarefa recebe só as tarefas dele.
export async function getPlan(viewer: Person, planId: string): Promise<OperationResult<PlanDetail>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  const { plan, members, context, role } = target.data;
  if (context && ticketChanged(plan, context.ticket)) await updatePlan(plan.id, { ticket: context.ticket });
  const rows = await listTasks(plan.id);
  return { success: true, data: toPlanDetail({ plan, members, rows, context, role, viewer, today: todayIso() }) };
}

// Uma leitura do banco por chamado e por requisição, mesmo que a seção seja desenhada mais de uma vez.
const readTicketPlan = cache(async (ticketId: number) => {
  const plan = await findPlanByTicket(ticketId);
  if (!plan) return null;
  const [members, rows] = await Promise.all([listMembers(plan.id), listTasks(plan.id)]);
  return { plan, members, rows };
});

// O plano de um chamado, para a seção dentro do chamado. `context` vem do Colabora, que já confirmou que quem vê é da
// equipe do chamado (chamada servidor → servidor; nunca vem do navegador): é gestor do planner, ou dono se foi quem
// criou. Sem plano: data null.
export async function getTicketPlan(viewer: Person, context: TicketContext): Promise<OperationResult<PlanDetail | null>> {
  const found = await readTicketPlan(context.ticket.id);
  if (!found) return { success: true, data: null };
  if (ticketChanged(found.plan, context.ticket)) await updatePlan(found.plan.id, { ticket: context.ticket });
  const role = found.members.some((member) => member.email === viewer.email && member.role === "owner") ? "owner" : "manager";
  return { success: true, data: toPlanDetail({ plan: found.plan, members: found.members, rows: found.rows, context, role, viewer, today: todayIso() }) };
}
