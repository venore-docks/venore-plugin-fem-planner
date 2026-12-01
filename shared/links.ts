import type { PlannerLinks } from "../contracts/types";

// Endereços montados a partir de PlannerLinks. Puro: servidor e navegador.

export const STANDALONE_BASE = "/planner";

export function planHref(links: PlannerLinks, planId: string): string {
  return `${links.planBase}/${planId}`;
}

export function ticketHref(links: PlannerLinks, ticketId: number): string | null {
  return links.ticketBase ? `${links.ticketBase}/${ticketId}` : null;
}

/** Mesmo caminho com a consulta trocada (valores vazios saem). */
export function withQuery(path: string, query: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
