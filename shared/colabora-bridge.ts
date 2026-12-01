import "server-only";
import { cache } from "react";
import { importActivePluginBarrel } from "@venore/plugin-sdk";
import type { TicketContext } from "../contracts/types";

// Colabora é dependência OPCIONAL (manifest.ts): o barrel dele só é carregado quando está instalado e ativo. Sem ele,
// nenhum plano é de chamado para fins de acesso (só participantes entram) e não há link para o chamado.
//
// O Colabora exporta no barrel (index.ts dele):
//   getPlannerTicketContext(ticketId)  o chamado e a equipe do setor, se quem está vendo é da equipe; senão null
//   PORTAL_TICKET_BASE                 "/colabora/chamado" (link do chamado na tela própria do Planner)
type ColaboraBarrel = {
  getPlannerTicketContext?: (ticketId: number) => Promise<TicketContext | null>;
  PORTAL_TICKET_BASE?: string;
};

const loadColabora = cache(() => importActivePluginBarrel<ColaboraBarrel>("colabora"));

/** O chamado visto pela pessoa logada, se ela é da equipe dele. Falha do Colabora = sem acesso de equipe. */
export const ticketContextFor = cache(async (ticketId: number): Promise<TicketContext | null> => {
  const colabora = await loadColabora();
  if (!colabora?.getPlannerTicketContext) return null;
  try {
    return await colabora.getPlannerTicketContext(ticketId);
  } catch {
    return null;
  }
});

/** Base do link do chamado no portal, ou null sem o Colabora. */
export async function colaboraTicketBase(): Promise<string | null> {
  const colabora = await loadColabora();
  return colabora?.PORTAL_TICKET_BASE ?? null;
}
