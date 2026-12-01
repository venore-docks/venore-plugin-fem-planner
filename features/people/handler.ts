import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../../contracts/types";
import { normalizeEmail } from "../../shared/tasks";
import { getViewer } from "../../shared/viewer";
import { isId } from "../save-task/validation";
import { addPlanMember, searchPeople } from "./service";

export async function searchPeopleHandler(input: { query?: unknown }): Promise<OperationResult<Person[]>> {
  const query = typeof input.query === "string" ? input.query.trim().slice(0, 80) : "";
  if (query.length < 2) return { success: true, data: [] };
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return searchPeople(query);
}

export async function addPlanMemberHandler(input: { planId?: unknown; email?: unknown }): Promise<OperationResult<Person>> {
  if (!isId(input.planId) || typeof input.email !== "string" || !input.email.includes("@")) {
    return { success: false, error: { code: "VALIDATION", message: "Escolha uma pessoa da lista." } };
  }
  const viewer = await getViewer();
  if (!viewer.success) return viewer;
  return addPlanMember(viewer.data, input.planId, normalizeEmail(input.email));
}
