import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../../contracts/types";
import { recordTicketEvent, ticketContextFor } from "../../shared/colabora-bridge";
import { PLAN_CREATED } from "../../shared/ticket-events";
import { addMember, findPlanByTicket, insertPlan } from "../../shared/plan-store";

export type CreatePlanInput = { title: string | null; ticketId: number | null };
export type CreatePlanResult = OperationResult<{ planId: string; created: boolean }>;

// Plano avulso (precisa de título) ou de chamado (só a equipe do chamado; título padrão = o do chamado). Um chamado tem
// um plano só: se já existe, devolve o existente.
export async function createPlan(viewer: Person, input: CreatePlanInput): Promise<CreatePlanResult> {
  if (input.ticketId === null) {
    if (!input.title) return { success: false, error: { code: "VALIDATION", message: "Dê um nome ao planner." } };
    const plan = await insertPlan({ title: input.title, ticket: null, createdBy: viewer });
    return { success: true, data: { planId: plan.id, created: true } };
  }

  const context = await ticketContextFor(input.ticketId);
  if (!context) return { success: false, error: { code: "FORBIDDEN", message: "Só a equipe do chamado cria o planner dele." } };
  const existing = await findPlanByTicket(input.ticketId);
  if (existing) {
    await addMember(existing.id, viewer);
    return { success: true, data: { planId: existing.id, created: false } };
  }
  try {
    const plan = await insertPlan({ title: input.title ?? context.ticket.title, ticket: context.ticket, createdBy: viewer });
    await recordTicketEvent(input.ticketId, PLAN_CREATED);
    return { success: true, data: { planId: plan.id, created: true } };
  } catch (error) {
    // Duas pessoas criando ao mesmo tempo: o índice único do chamado segura a segunda.
    const raced = await findPlanByTicket(input.ticketId);
    if (!raced) throw error;
    await addMember(raced.id, viewer);
    return { success: true, data: { planId: raced.id, created: false } };
  }
}
