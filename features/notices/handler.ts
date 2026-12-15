import "server-only";
import { onTicketState } from "./service";

// Exposto no barrel para o Colabora. Sem sessão (pode vir do webhook do Zammad); nunca lança.
export async function onTicketStateChangeHandler(input: { ticketId?: unknown; change?: unknown; actorEmail?: unknown }): Promise<number> {
  try {
    if (typeof input.ticketId !== "number" || !Number.isInteger(input.ticketId) || input.ticketId <= 0) return 0;
    if (input.change !== "paused" && input.change !== "closed") return 0;
    return await onTicketState({ ticketId: input.ticketId, change: input.change, actorEmail: typeof input.actorEmail === "string" ? input.actorEmail : null });
  } catch {
    console.warn(`[planner] aviso de estado do chamado ${String(input.ticketId)} falhou`);
    return 0;
  }
}
