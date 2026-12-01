import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Person } from "../contracts/types";
import { normalizeEmail } from "./tasks";

// Quem está usando o Planner: a pessoa logada no portal, pelo e-mail. Uma leitura por requisição.
export const getViewer = cache(async (): Promise<OperationResult<Person>> => {
  const user = await getCurrentUser();
  if (!user.success || !user.data) return { success: false, error: { code: "UNAUTHENTICATED", message: "Entre na sua conta para usar o Planner." } };
  const email = user.data.email ? normalizeEmail(user.data.email) : "";
  if (!email) return { success: false, error: { code: "NO_EMAIL", message: "Sua conta não tem e-mail. O Planner identifica as pessoas pelo e-mail." } };
  return { success: true, data: { email, name: user.data.name?.trim() || email } };
});
