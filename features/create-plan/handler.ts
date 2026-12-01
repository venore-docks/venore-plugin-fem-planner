import "server-only";
import { cleanTitle } from "../../shared/tasks";
import { getViewer } from "../../shared/viewer";
import { createPlan, type CreatePlanResult } from "./service";

export async function createPlanHandler(input: { title?: unknown; ticketId?: unknown }): Promise<CreatePlanResult> {
  const ticketId = input.ticketId === undefined || input.ticketId === null ? null : Number(input.ticketId);
  if (ticketId !== null && (!Number.isInteger(ticketId) || ticketId <= 0)) return { success: false, error: { code: "VALIDATION", message: "Chamado inválido." } };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return createPlan(viewer.data, { title: cleanTitle(input.title), ticketId });
}
