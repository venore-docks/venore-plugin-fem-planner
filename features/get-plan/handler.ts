import "server-only";
import { cache } from "react";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PlanDetail, TicketContext } from "../../contracts/types";
import { countOpenTasksOfTicket } from "../../shared/plan-store";
import { getViewer } from "../../shared/viewer";
import { getPlan, getTicketExtras, getTicketPlan, type TicketExtras } from "./service";

const NOT_FOUND = { success: false as const, error: { code: "NOT_FOUND", message: "Planner não encontrado." } };

// Cabeçalho (moldura) e conteúdo da mesma página leem o plano uma vez só.
export const getPlanHandler = cache(async (planId: string): Promise<OperationResult<PlanDetail>> => {
  if (typeof planId !== "string" || planId.length === 0 || planId.length > 64) return NOT_FOUND;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return getPlan(viewer.data, planId);
});

// Só para o Colabora (servidor), que já checou a equipe do chamado.
export async function getTicketPlanHandler(context: TicketContext): Promise<OperationResult<PlanDetail | null>> {
  if (!Number.isInteger(context.ticket.id) || context.ticket.id <= 0) return { success: true, data: null };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return getTicketPlan(viewer.data, context);
}

// Só para o card do chamado (servidor), dentro do TicketPlannerSection, que o Colabora desenha depois de conferir a
// equipe: as tarefas deste chamado em outros planners e os atalhos "Nova tarefa…" e "Vincular…". As ações que vêm do
// navegador (criar e ligar) conferem o planner, a tarefa e o chamado de novo, em nome de quem age.
export async function getTicketExtrasHandler(ticketId: number): Promise<TicketExtras> {
  const empty: TicketExtras = { me: null, elsewhere: [], addable: [], linkable: [] };
  if (!Number.isInteger(ticketId) || ticketId <= 0) return empty;
  const viewer = await getViewer();
  if (!viewer.success) return empty;
  return getTicketExtras(viewer.data, ticketId);
}

// Só para o Colabora (servidor), na tela de um chamado que a EQUIPE está vendo: quantas tarefas seguem abertas para
// este chamado, para o aviso (sem bloqueio) ao concluir. Só o número: nenhum nome de tarefa ou de planner.
export async function countOpenTicketTasksHandler(ticketId: number): Promise<number> {
  if (!Number.isInteger(ticketId) || ticketId <= 0) return 0;
  const viewer = await getViewer();
  if (!viewer.success) return 0;
  return countOpenTasksOfTicket(ticketId);
}
