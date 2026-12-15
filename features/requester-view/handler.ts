import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { RequesterPlan } from "../../shared/requester-plan";
import { getViewer } from "../../shared/viewer";
import { getRequesterPlan, setRequesterVisibility } from "./service";

const INVALID = { success: false as const, error: { code: "VALIDATION", message: "Pedido inválido." } };

export async function setRequesterVisibilityHandler(input: { planId?: unknown; shown?: unknown }): Promise<OperationResult<{ previous: boolean }>> {
  if (typeof input.planId !== "string" || input.planId.length === 0 || input.planId.length > 64 || typeof input.shown !== "boolean") return INVALID;
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return setRequesterVisibility(viewer.data, input.planId, input.shown);
}

// Para o Colabora (servidor), na tela do chamado vista pelo solicitante. Falha de leitura = nada a mostrar.
export async function getRequesterPlanHandler(ticketId: number): Promise<RequesterPlan | null> {
  if (!Number.isInteger(ticketId) || ticketId <= 0) return null;
  const viewer = await getViewer();
  if (!viewer.success) return null;
  try {
    return await getRequesterPlan(ticketId);
  } catch {
    console.warn(`[planner] plano de atendimento indisponivel (chamado ${ticketId})`);
    return null;
  }
}
