import type { PlanDetail, PlanTicket, Person, TaskStatus, TaskView, TicketContext } from "../contracts/types";
import type { PlanRow, TaskRow } from "./plan-store";
import { finalDue, isLate, isTaskStatus, mergePeople, progress } from "./tasks";

// Linhas do banco → DTOs das telas. Sem regra além de formatar.

export function ticketOf(plan: PlanRow): PlanTicket | null {
  if (plan.ticketId === null) return null;
  return { id: plan.ticketId, number: plan.ticketNumber ?? String(plan.ticketId), title: plan.ticketTitle ?? "", group: plan.ticketGroup ?? "" };
}

export function toTaskView(row: TaskRow, today: string): TaskView {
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
  };
}

export function toPlanDetail(plan: PlanRow, members: Person[], rows: TaskRow[], context: TicketContext | null, today: string): PlanDetail {
  const taskViews = rows.map((row) => toTaskView(row, today));
  const { done, total } = progress(taskViews);
  return {
    id: plan.id,
    title: plan.title,
    ticket: context?.ticket ?? ticketOf(plan),
    createdBy: { email: plan.createdByEmail, name: plan.createdByName },
    members,
    people: mergePeople(members, context?.people ?? []),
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
