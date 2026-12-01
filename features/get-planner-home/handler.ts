import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PlannerHomeData } from "../../contracts/types";
import { getViewer } from "../../shared/viewer";
import { getPlannerHome } from "./service";

export async function getPlannerHomeHandler(): Promise<OperationResult<PlannerHomeData>> {
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return getPlannerHome(viewer.data);
}
