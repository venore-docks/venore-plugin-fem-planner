import "server-only";
import { cache } from "react";
import { importActivePluginBarrel } from "@venore/plugin-sdk";
import type { TicketContext, TicketHit, TicketInfo } from "../contracts/types";

// Colabora é dependência OPCIONAL (manifest.ts): o barrel dele só é carregado quando está instalado e ativo. Sem ele,
// nenhum plano é de chamado para fins de acesso (só participantes entram) e não há link para o chamado.
//
// O Colabora exporta no barrel (index.ts dele):
//   getPlannerTicketContext(ticketId)  o chamado e a equipe do setor, se quem está vendo é da equipe; senão null
//   getPlannerTickets(ids)             os chamados que quem está vendo pode abrir, com estado, responsável e prazo
//   searchTickets({ term, filter })    busca por número ou título, só no que a pessoa pode abrir
//   recordPlannerEvent({ ticketId, text })  grava um evento do Planner no Histórico do chamado
//   PORTAL_TICKET_BASE                 "/colabora/chamado" (link do chamado na tela própria do Planner)
//
// REGRA (o Colabora manda): todo dado de chamado mostrado pelo Planner vem destas chamadas, feitas em nome de quem
// está vendo, a cada leitura. O Planner não guarda nem repassa dado de chamado de uma pessoa para outra.
type ColaboraHit = { id: number; number: string; title: string; group: string; stateLabel: string; closed: boolean };
type ColaboraBarrel = {
  getPlannerTicketContext?: (ticketId: number) => Promise<TicketContext | null>;
  getPlannerTickets?: (ticketIds: number[]) => Promise<TicketInfo[] | null>;
  recordPlannerEvent?: (input: { ticketId: number; text: string }) => Promise<boolean>;
  getPlannerTicketAudience?: (ticketId: number) => Promise<TicketAudience | null>;
  searchTickets?: (input: { term: string; filter?: "all" | "open" | "closed" }) => Promise<{ success: true; data: { hits: ColaboraHit[] } } | { success: false; error: { message: string } }>;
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

const readTicketInfos = cache(async (key: string): Promise<Map<number, TicketInfo>> => {
  const colabora = await loadColabora();
  if (!colabora?.getPlannerTickets || key === "") return new Map();
  try {
    const infos = await colabora.getPlannerTickets(key.split(",").map(Number));
    return new Map((infos ?? []).map((info) => [info.id, info]));
  } catch {
    return new Map();
  }
});

/**
 * Os chamados (por id) que a pessoa logada pode abrir. Quem não está no mapa é "Chamado restrito": sem o Colabora, com
 * o Colabora fora do ar ou sem acesso, o resultado é o mesmo (nada é mostrado). Uma leitura por conjunto e requisição.
 */
export function ticketInfosFor(ticketIds: (number | null)[]): Promise<Map<number, TicketInfo>> {
  const ids = [...new Set(ticketIds.filter((id): id is number => id !== null))].sort((a, b) => a - b);
  return readTicketInfos(ids.join(","));
}

/** Busca de chamados por número ou título, só entre os que a pessoa logada pode abrir. */
export async function searchTicketsFor(term: string): Promise<TicketHit[]> {
  const colabora = await loadColabora();
  if (!colabora?.searchTickets) return [];
  try {
    const result = await colabora.searchTickets({ term, filter: "all" });
    if (!result.success) return [];
    return result.data.hits.map((hit) => ({ id: hit.id, number: hit.number, title: hit.title, group: hit.group, stateLabel: hit.stateLabel, closed: hit.closed }));
  } catch {
    return [];
  }
}

/**
 * Registra no Histórico do chamado um evento do Planner (texto pronto, de shared/ticket-events.ts). Acessório: sem o
 * Colabora, ou se ele falhar, a ação do Planner segue valendo e nada é registrado.
 */
export async function recordTicketEvent(ticketId: number | null, text: string): Promise<void> {
  if (ticketId === null) return;
  const colabora = await loadColabora();
  if (!colabora?.recordPlannerEvent) return;
  try {
    await colabora.recordPlannerEvent({ ticketId, text });
  } catch {
    // O Colabora já registra a falha no log dele.
  }
}

/** Quem pode abrir um chamado pela regra do Colabora (e-mails): responsável, solicitante e gestores do setor. */
export type TicketAudience = { owner: string | null; requester: string | null; managers: string[] };

/**
 * Para decidir quem RECEBE aviso sobre um chamado (nunca para mostrar o chamado a alguém). Sem o Colabora, ou se ele
 * não responder: null, e ninguém é avisado.
 */
export async function ticketAudienceFor(ticketId: number): Promise<TicketAudience | null> {
  const colabora = await loadColabora();
  if (!colabora?.getPlannerTicketAudience) return null;
  try {
    return await colabora.getPlannerTicketAudience(ticketId);
  } catch {
    return null;
  }
}
