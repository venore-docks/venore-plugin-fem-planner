import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { getViewer } from "../../shared/viewer";
import { isId } from "../save-task/validation";
import { removePlan } from "./service";

export async function deletePlanHandler(input: { planId?: unknown }): Promise<OperationResult<{ ticketId: number | null }>> {
  if (!isId(input.planId)) return { success: false, error: { code: "VALIDATION", message: "Planner inválido." } };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return removePlan(viewer.data, input.planId);
}
