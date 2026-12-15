import type { Member, PlanDetail, PlanTicket, Person, TaskStatus, TaskView, TicketContext } from "../contracts/types";
import { planPermissions, seesWholePlan, taskPermissions, type PlanRole, type TaskPermissions } from "./access";
import type { PlanRow, TaskRow } from "./plan-store";
import { finalDue, isLate, isTaskStatus, mergePeople, progress } from "./tasks";

// Linhas do banco → DTOs das telas. A única regra aqui é o recorte por papel (o convidado recebe só as tarefas dele).

export function ticketOf(plan: PlanRow): PlanTicket | null {
  if (plan.ticketId === null) return null;
  return { id: plan.ticketId, number: plan.ticketNumber ?? String(plan.ticketId), title: plan.ticketTitle ?? "", group: plan.ticketGroup ?? "" };
}

/** O que `viewerEmail`, com o papel `role` no planner, pode numa tarefa. */
export function taskCan(row: Pick<TaskRow, "assigneeEmail" | "createdByEmail">, role: PlanRole, viewerEmail: string): TaskPermissions {
  return taskPermissions(role, { isAssignee: row.assigneeEmail === viewerEmail, isCreator: row.createdByEmail === viewerEmail });
}

export function toTaskView(row: TaskRow, today: string, can: TaskPermissions): TaskView {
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
    can,
  };
}

export function toPlanDetail(input: {
  plan: PlanRow;
  members: Member[];
  rows: TaskRow[];
  context: TicketContext | null;
  role: Exclude<PlanRole, "none">;
  viewer: Person;
  today: string;
}): PlanDetail {
  const { plan, context, role, viewer, today } = input;
  const whole = seesWholePlan(role);
  const taskViews = input.rows.flatMap((row) => {
    const can = taskCan(row, role, viewer.email);
    return can.view ? [toTaskView(row, today, can)] : [];
  });
  const { done, total } = progress(taskViews);
  return {
    id: plan.id,
    title: plan.title,
    ticket: context?.ticket ?? ticketOf(plan),
    createdBy: { email: plan.createdByEmail, name: plan.createdByName },
    role,
    can: planPermissions(role, plan.ticketId !== null),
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
