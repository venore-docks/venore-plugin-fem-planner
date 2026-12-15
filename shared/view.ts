import type { Member, PlanDetail, PlanTicket, Person, TaskStatus, TaskTicket, TaskView, TicketContext, TicketInfo } from "../contracts/types";
import { planPermissions, seesWholePlan, taskPermissions, type PlanRole, type TaskPermissions } from "./access";
import type { PlanRow, TaskRow } from "./plan-store";
import { finalDue, isLate, isTaskStatus, mergePeople, progress } from "./tasks";
import { requesterTaskState } from "./requester-plan";
import { syncWarnings } from "./ticket-sync";

// Linhas do banco → DTOs das telas. As regras aqui são dois recortes: por papel (o convidado recebe só as tarefas dele)
// e por acesso ao chamado (`infos` só tem os chamados que QUEM ESTÁ VENDO pode abrir; o resto vira "restrito", sem
// número nem título). As cópias do chamado guardadas no plano (ticket_title…) NÃO são mostradas a ninguém.

export type TicketInfos = Map<number, TicketInfo>;

/** Nome mostrado no lugar do nome de um planner cujo chamado a pessoa não pode abrir. */
export const RESTRICTED_PLAN_TITLE = "Planner de um chamado restrito";

function planTicketOf(info: TicketInfo): PlanTicket {
  return { id: info.id, number: info.number, title: info.title, group: info.group };
}

/** Cabeçalho de um plano conforme o acesso de quem vê ao chamado dele. */
export function planHeader(plan: PlanRow, infos: TicketInfos): { title: string; ticket: PlanTicket | null; ticketInfo: TicketInfo | null; ticketRestricted: boolean } {
  if (plan.ticketId === null) return { title: plan.title, ticket: null, ticketInfo: null, ticketRestricted: false };
  const info = infos.get(plan.ticketId) ?? null;
  if (!info) return { title: RESTRICTED_PLAN_TITLE, ticket: null, ticketInfo: null, ticketRestricted: true };
  return { title: plan.title, ticket: planTicketOf(info), ticketInfo: info, ticketRestricted: false };
}

/** O que `viewerEmail`, com o papel `role` no planner, pode numa tarefa. */
export function taskCan(row: Pick<TaskRow, "assigneeEmail" | "createdByEmail">, role: PlanRole, viewerEmail: string): TaskPermissions {
  return taskPermissions(role, { isAssignee: row.assigneeEmail === viewerEmail, isCreator: row.createdByEmail === viewerEmail });
}

/** O chamado de uma tarefa: o dela ou, sem vínculo próprio, o do planner. */
export function taskTicketOf(row: Pick<TaskRow, "ticketId">, planTicketId: number | null, infos: TicketInfos): TaskTicket | null {
  const id = row.ticketId ?? planTicketId;
  if (id === null) return null;
  return { linked: row.ticketId !== null, info: infos.get(id) ?? null };
}

export function toTaskView(row: TaskRow, today: string, can: TaskPermissions, ticket: TaskTicket | null, requester: TaskView["requester"] = null): TaskView {
  const status: TaskStatus = isTaskStatus(row.status) ? row.status : "todo";
  return {
    id: row.id,
    planId: row.planId,
    title: row.title,
    description: row.description,
    status,
    assignee: row.assigneeEmail ? { email: row.assigneeEmail, name: row.assigneeName ?? row.assigneeEmail } : null,
    startDate: row.startDate,
    dueDate: row.dueDate,
    late: isLate(status, row.dueDate, today),
    position: row.position,
    ticket,
    requester,
    warnings: ticket?.info ? syncWarnings({ status, assigneeEmail: row.assigneeEmail, assigneeName: row.assigneeName, dueDate: row.dueDate }, ticket.info, today).map((warning) => warning.text) : [],
    can,
  };
}

export function toPlanDetail(input: {
  plan: PlanRow;
  members: Member[];
  rows: TaskRow[];
  context: TicketContext | null;
  infos: TicketInfos;
  role: Exclude<PlanRole, "none">;
  viewer: Person;
  today: string;
}): PlanDetail {
  const { plan, context, infos, role, viewer, today } = input;
  const whole = seesWholePlan(role);
  const planCan = planPermissions(role, plan.ticketId !== null);
  const planTicketId = plan.ticketId;
  const taskViews = input.rows.flatMap((row) => {
    const can = taskCan(row, role, viewer.email);
    const requester = planCan.requesterView && planTicketId !== null ? { state: requesterTaskState(row, planTicketId), canChange: true } : null;
    return can.view ? [toTaskView(row, today, can, taskTicketOf(row, plan.ticketId, infos), requester)] : [];
  });
  const { done, total } = progress(taskViews);
  return {
    id: plan.id,
    ...planHeader(plan, infos),
    createdBy: { email: plan.createdByEmail, name: plan.createdByName },
    role,
    showToRequester: plan.showToRequester,
    can: planCan,
    me: viewer,
    members: whole ? input.members : [],
    people: whole ? mergePeople(input.members, context?.people ?? []) : [],
    tasks: taskViews,
    done,
    total,
    dueDate: finalDue(taskViews),
    today,
  };
}

/** A cópia do chamado mudou (título ou setor)? */
export function ticketChanged(plan: PlanRow, ticket: PlanTicket): boolean {
  return plan.ticketTitle !== ticket.title || plan.ticketGroup !== ticket.group || plan.ticketNumber !== ticket.number;
}
