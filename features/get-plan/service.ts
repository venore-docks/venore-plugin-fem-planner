import "server-only";
import { cache } from "react";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person, PlanDetail, TicketContext } from "../../contracts/types";
import { ticketInfosFor } from "../../shared/colabora-bridge";
import { todayIso } from "../../shared/dates";
import { loadAccessiblePlan } from "../../shared/plan-access";
import { linkableTasks, type LinkableGroup } from "../../shared/linkable";
import {
  findPlanByTicket,
  listMembers,
  listMembershipsOf,
  listPlansLinkedToTicket,
  listTasks,
  listTasksOfPlans,
  updatePlan,
  type PlanRow,
  type TaskRow,
} from "../../shared/plan-store";
import { ticketChanged, toPlanDetail, type TicketInfos } from "../../shared/view";

// Os chamados de um plano (o dele e os ligados às tarefas) que QUEM ESTÁ VENDO pode abrir: uma leitura no Colabora,
// em nome da pessoa. `context` (equipe do chamado) já traz o chamado do plano e poupa a espera por ele.
async function infosFor(plan: PlanRow, rows: TaskRow[], context: TicketContext | null): Promise<TicketInfos> {
  const infos = new Map(await ticketInfosFor([plan.ticketId, ...rows.map((row) => row.ticketId)]));
  if (context?.info) infos.set(context.info.id, context.info);
  return infos;
}

// Um plano, para quem tem papel nele (shared/access.ts). O convidado de tarefa recebe só as tarefas dele.
export async function getPlan(viewer: Person, planId: string): Promise<OperationResult<PlanDetail>> {
  const target = await loadAccessiblePlan(planId, viewer);
  if (!target.success) return target;
  const { plan, members, context, role } = target.data;
  if (context && ticketChanged(plan, context.ticket)) await updatePlan(plan.id, { ticket: context.ticket });
  const rows = await listTasks(plan.id);
  const infos = await infosFor(plan, rows, context);
  return { success: true, data: toPlanDetail({ plan, members, rows, context, infos, role, viewer, today: todayIso() }) };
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
  const infos = await infosFor(found.plan, found.rows, context);
  return { success: true, data: toPlanDetail({ plan: found.plan, members: found.members, rows: found.rows, context, infos, role, viewer, today: todayIso() }) };
}

export type PlannedIn = { planId: string; title: string };

// "Planejado em": os planners (fora o do próprio chamado) com tarefa ligada a este chamado, só os que QUEM ESTÁ VENDO
// pode abrir, pelo papel dela em cada um. O convidado de tarefa vê o nome do planner; quem não tem papel, nada.
export async function getPlannedIn(viewer: Person, ticketId: number): Promise<PlannedIn[]> {
  const plans = await listPlansLinkedToTicket(ticketId);
  const found = await Promise.all(plans.map((plan) => getPlan(viewer, plan.id)));
  return found.flatMap((result) => (result.success ? [{ planId: result.data.id, title: result.data.title }] : []));
}

// "Vincular tarefa" no chamado: as tarefas de quem está vendo que podem ser ligadas a ele (regra em shared/linkable.ts).
// Só os planners avulsos entram, então o papel é o guardado em plan_members (sem leitura no Colabora).
export async function getLinkableTasks(viewer: Person): Promise<LinkableGroup[]> {
  const memberships = (await listMembershipsOf(viewer.email)).filter((membership) => membership.plan.ticketId === null);
  const rows = await listTasksOfPlans(memberships.map((membership) => membership.plan.id));
  const plans = memberships.map(({ plan, role }) => ({ id: plan.id, title: plan.title, ticketId: plan.ticketId, role }));
  return linkableTasks(viewer.email, plans, rows);
}
