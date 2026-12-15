import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@venore/plugin-sdk";
import { planMembers, plans, tasks } from "../database/schema";
import type { Member, Person, PlanTicket, TaskStatus } from "../contracts/types";
import { isStoredRole, type StoredRole } from "./access";

// Único ponto de acesso ao banco do Planner (schema `planner`). Sem regra de negócio: quem decide é o service.

export type PlanRow = typeof plans.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;

export async function findPlan(planId: string): Promise<PlanRow | null> {
  const [row] = await db.select().from(plans).where(eq(plans.id, planId)).limit(1);
  return row ?? null;
}

export async function findPlanByTicket(ticketId: number): Promise<PlanRow | null> {
  const [row] = await db.select().from(plans).where(eq(plans.ticketId, ticketId)).limit(1);
  return row ?? null;
}

export async function insertPlan(input: { title: string; ticket: PlanTicket | null; createdBy: Person }): Promise<PlanRow> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(plans)
      .values({
        title: input.title,
        ticketId: input.ticket?.id ?? null,
        ticketNumber: input.ticket?.number ?? null,
        ticketTitle: input.ticket?.title ?? null,
        ticketGroup: input.ticket?.group ?? null,
        createdByEmail: input.createdBy.email,
        createdByName: input.createdBy.name,
      })
      .returning();
    await tx.insert(planMembers).values({ planId: row.id, email: input.createdBy.email, name: input.createdBy.name, role: "owner" }).onConflictDoNothing();
    return row;
  });
}

export async function updatePlan(planId: string, patch: { title?: string; ticket?: PlanTicket; showToRequester?: boolean }): Promise<void> {
  await db
    .update(plans)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.showToRequester !== undefined ? { showToRequester: patch.showToRequester } : {}),
      ...(patch.ticket ? { ticketNumber: patch.ticket.number, ticketTitle: patch.ticket.title, ticketGroup: patch.ticket.group } : {}),
      updatedAt: new Date(),
    })
    .where(eq(plans.id, planId));
}

/** Apaga o plano; tarefas e participantes vão junto (FK com cascade). */
export async function deletePlan(planId: string): Promise<void> {
  await db.delete(plans).where(eq(plans.id, planId));
}

export async function listMembers(planId: string): Promise<Member[]> {
  const rows = await db
    .select({ email: planMembers.email, name: planMembers.name, role: planMembers.role })
    .from(planMembers)
    .where(eq(planMembers.planId, planId))
    .orderBy(asc(planMembers.addedAt));
  return rows.map((row) => ({ email: row.email, name: row.name, role: isStoredRole(row.role) ? row.role : "member" }));
}

/** Entra como membro. Quem já participa fica como está (o papel não muda). */
export async function addMember(planId: string, person: Person): Promise<void> {
  await db.insert(planMembers).values({ planId, email: person.email, name: person.name, role: "member" }).onConflictDoNothing();
}

export async function removeMember(planId: string, email: string): Promise<void> {
  await db.delete(planMembers).where(and(eq(planMembers.planId, planId), eq(planMembers.email, email)));
}

export async function setMemberRole(planId: string, email: string, role: StoredRole): Promise<void> {
  await db.update(planMembers).set({ role }).where(and(eq(planMembers.planId, planId), eq(planMembers.email, email)));
}

/** Passa a posse: o novo dono vira owner e o antigo fica como gestor, numa transação (nunca dois donos, nunca nenhum). */
export async function transferOwnership(planId: string, fromEmail: string, toEmail: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(planMembers).set({ role: "manager" }).where(and(eq(planMembers.planId, planId), eq(planMembers.email, fromEmail)));
    await tx.update(planMembers).set({ role: "owner" }).where(and(eq(planMembers.planId, planId), eq(planMembers.email, toEmail)));
    await tx.update(plans).set({ updatedAt: new Date() }).where(eq(plans.id, planId));
  });
}

/** A pessoa tem alguma tarefa (de qualquer etapa) neste plano? É o que faz dela convidada de tarefa. */
export async function hasTaskOf(planId: string, email: string): Promise<boolean> {
  const [row] = await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.planId, planId), eq(tasks.assigneeEmail, email))).limit(1);
  return row !== undefined;
}

export async function listTasks(planId: string): Promise<TaskRow[]> {
  return db.select().from(tasks).where(eq(tasks.planId, planId)).orderBy(asc(tasks.position), asc(tasks.createdAt));
}

export async function findTask(taskId: string): Promise<TaskRow | null> {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  return row ?? null;
}

export async function insertTask(input: {
  planId: string;
  title: string;
  assignee: Person | null;
  dueDate: string | null;
  createdByEmail: string;
  ticketId?: number | null;
}): Promise<TaskRow> {
  return db.transaction(async (tx) => {
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${tasks.position}), -1) + 1` })
      .from(tasks)
      .where(eq(tasks.planId, input.planId));
    const [row] = await tx
      .insert(tasks)
      .values({
        planId: input.planId,
        title: input.title,
        assigneeEmail: input.assignee?.email ?? null,
        assigneeName: input.assignee?.name ?? null,
        dueDate: input.dueDate,
        ticketId: input.ticketId ?? null,
        createdByEmail: input.createdByEmail,
        position: Number(next),
      })
      .returning();
    await tx.update(plans).set({ updatedAt: new Date() }).where(eq(plans.id, input.planId));
    return row;
  });
}

export type TaskPatch = {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  assignee?: Person | null;
  startDate?: string | null;
  dueDate?: string | null;
  ticketId?: number | null;
  hiddenFromRequester?: boolean;
};

export async function updateTask(taskId: string, planId: string, patch: TaskPatch): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(tasks)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.status !== undefined ? { status: patch.status, doneAt: patch.status === "done" ? now : null } : {}),
        ...(patch.assignee !== undefined ? { assigneeEmail: patch.assignee?.email ?? null, assigneeName: patch.assignee?.name ?? null } : {}),
        ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
        ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
        ...(patch.ticketId !== undefined ? { ticketId: patch.ticketId } : {}),
        ...(patch.hiddenFromRequester !== undefined ? { hiddenFromRequester: patch.hiddenFromRequester } : {}),
        updatedAt: now,
      })
      .where(eq(tasks.id, taskId));
    await tx.update(plans).set({ updatedAt: now }).where(eq(plans.id, planId));
  });
}

export async function deleteTask(taskId: string): Promise<void> {
  await db.delete(tasks).where(eq(tasks.id, taskId));
}

/** Planos de que a pessoa participa, mais recentes primeiro. */
export async function listPlansOf(email: string): Promise<PlanRow[]> {
  return db
    .select({ plan: plans })
    .from(plans)
    .innerJoin(planMembers, and(eq(planMembers.planId, plans.id), eq(planMembers.email, email)))
    .orderBy(sql`${plans.updatedAt} desc`)
    .then((rows) => rows.map((row) => row.plan));
}

/** Planos de que a pessoa participa, com o papel guardado dela (para o "Vincular tarefa" do chamado). */
export async function listMembershipsOf(email: string): Promise<{ plan: PlanRow; role: string }[]> {
  return db
    .select({ plan: plans, role: planMembers.role })
    .from(plans)
    .innerJoin(planMembers, and(eq(planMembers.planId, plans.id), eq(planMembers.email, email)))
    .orderBy(sql`${plans.updatedAt} desc`);
}

/** Quem participa dos planos dados, numa leitura só. */
export async function listMembersOfPlans(planIds: string[]): Promise<{ planId: string; email: string; name: string }[]> {
  if (planIds.length === 0) return [];
  return db
    .select({ planId: planMembers.planId, email: planMembers.email, name: planMembers.name })
    .from(planMembers)
    .where(inArray(planMembers.planId, planIds))
    .orderBy(asc(planMembers.name));
}

/** Tarefas dos planos dados (para resumir cada plano numa leitura só). */
export async function listTasksOfPlans(planIds: string[]): Promise<TaskRow[]> {
  if (planIds.length === 0) return [];
  return db.select().from(tasks).where(inArray(tasks.planId, planIds));
}

/** Tarefas em aberto com a pessoa, de qualquer plano, com o plano junto. */
export async function listOpenTasksOf(email: string): Promise<{ task: TaskRow; plan: PlanRow }[]> {
  return db
    .select({ task: tasks, plan: plans })
    .from(tasks)
    .innerJoin(plans, eq(plans.id, tasks.planId))
    .where(and(eq(tasks.assigneeEmail, email), ne(tasks.status, "done")));
}

/** Planos com alguma tarefa ligada ao chamado (fora o planner do próprio chamado), para o "Planejado em". */
export async function listPlansLinkedToTicket(ticketId: number): Promise<PlanRow[]> {
  const rows = await db.selectDistinct({ plan: plans }).from(plans).innerJoin(tasks, eq(tasks.planId, plans.id)).where(eq(tasks.ticketId, ticketId));
  return rows.map((row) => row.plan).filter((plan) => plan.ticketId !== ticketId);
}

/** Tarefas não concluídas ligadas a um chamado: as do planner dele (sem vínculo próprio) e as de outros planners. */
export async function countOpenTasksOfTicket(ticketId: number): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(*)` })
    .from(tasks)
    .innerJoin(plans, eq(plans.id, tasks.planId))
    .where(and(ne(tasks.status, "done"), sql`coalesce(${tasks.ticketId}, ${plans.ticketId}) = ${ticketId}`));
  return Number(row?.total ?? 0);
}

/** Tarefas abertas, com responsável, com entrega entre os dois dias (lembretes de entrega). */
export async function listDueTasks(fromDay: string, toDay: string): Promise<TaskRow[]> {
  return db
    .select()
    .from(tasks)
    .where(and(ne(tasks.status, "done"), isNotNull(tasks.assigneeEmail), gte(tasks.dueDate, fromDay), lte(tasks.dueDate, toDay)))
    .limit(500);
}

export async function setDueNotice(taskId: string, mark: string): Promise<void> {
  await db.update(tasks).set({ dueNotice: mark }).where(eq(tasks.id, taskId));
}

/** Tarefas abertas, com responsável, cujo chamado é este: o da tarefa ou, sem vínculo próprio, o do planner. */
export async function listOpenTasksOfTicket(ticketId: number): Promise<TaskRow[]> {
  const rows = await db
    .select({ task: tasks })
    .from(tasks)
    .innerJoin(plans, eq(plans.id, tasks.planId))
    .where(and(ne(tasks.status, "done"), isNotNull(tasks.assigneeEmail), sql`coalesce(${tasks.ticketId}, ${plans.ticketId}) = ${ticketId}`))
    .limit(200);
  return rows.map((row) => row.task);
}

export async function countOpenTasksOfPlan(planId: string): Promise<number> {
  const [row] = await db.select({ total: sql<number>`count(*)` }).from(tasks).where(and(eq(tasks.planId, planId), ne(tasks.status, "done")));
  return Number(row?.total ?? 0);
}
