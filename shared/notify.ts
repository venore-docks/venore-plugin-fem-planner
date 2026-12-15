import "server-only";
import { findUserByEmail } from "@venore/plugin-sdk/auth";
import { notifyInbox } from "@venore/plugin-sdk/notifications";
import type { Member } from "../contracts/types";
import { ticketAudienceFor } from "./colabora-bridge";
import { STANDALONE_BASE } from "./links";
import { deliverable, type Notice } from "./notices";
import type { PlanRow } from "./plan-store";

// Envio dos avisos do Planner para a caixa de avisos do site (core: notifyInbox; alerta no cabeçalho e lista em
// /avisos). Não é e-mail nem push. Acessório: nada aqui derruba a ação que gerou o aviso.

/** Os links dos avisos apontam para a tela própria do Planner (existe em toda instalação). */
export const NOTICE_BASE = STANDALONE_BASE;

async function actorIdOf(email: string): Promise<string | null> {
  const user = await findUserByEmail({ email });
  return user.success && user.data && user.data.status === "approved" ? user.data.id : null;
}

/** Entrega os avisos, menos para quem gerou o evento (`actorEmail`; null = sistema). */
export async function sendNotices(notices: Notice[], actorEmail: string | null): Promise<number> {
  let sent = 0;
  try {
    const ids = new Map<string, string | null>();
    for (const notice of deliverable(notices, actorEmail)) {
      if (!ids.has(notice.to)) ids.set(notice.to, await actorIdOf(notice.to));
      const actorId = ids.get(notice.to);
      if (!actorId) continue;
      const result = await notifyInbox({ source: "planner", actorId, title: notice.title, body: notice.body, url: notice.url, groupKey: notice.groupKey });
      if (result.success && result.data.stored) sent += 1;
    }
  } catch {
    console.warn("[planner] aviso nao enviado");
  }
  return sent;
}

/**
 * Quem acompanha um planner como gestor, para os avisos de tarefa concluída. Avulso: dono e gestores. De chamado: o
 * responsável pelo chamado e os gestores do setor, como o Colabora informa agora (acompanha a realocação); sem o
 * Colabora, ninguém.
 */
export async function managersOf(plan: PlanRow, members: Member[]): Promise<string[]> {
  if (plan.ticketId === null) return members.filter((member) => member.role === "owner" || member.role === "manager").map((member) => member.email);
  const audience = await ticketAudienceFor(plan.ticketId);
  if (!audience) return [];
  return [...new Set([audience.owner, ...audience.managers].filter((email): email is string => Boolean(email)))];
}
