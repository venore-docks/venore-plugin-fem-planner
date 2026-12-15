import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { ticketAudienceFor } from "../../shared/colabora-bridge";
import { addDays, todayIso } from "../../shared/dates";
import { dueKind, dueMark, dueNotice, ticketStateNotices, type TicketStateChange } from "../../shared/notices";
import { NOTICE_BASE, sendNotices } from "../../shared/notify";
import { listDueTasks, listOpenTasksOfTicket, setDueNotice } from "../../shared/plan-store";
import { normalizeEmail } from "../../shared/tasks";

// Quantos dias para trás um "venceu" ainda é avisado: evita desenterrar tarefas antigas na primeira execução.
const LATE_WINDOW_DAYS = 3;

// Tarefa agendada (contributions.ts, de hora em hora): "vence amanhã" e "venceu" para o responsável. Cada tarefa
// guarda o último lembrete avisado (`due_notice`), então rodar de novo não repete; mudar a entrega libera outro.
export async function sendDueReminders(): Promise<OperationResult<{ sent: number }>> {
  const today = todayIso();
  const tomorrow = addDays(today, 1);
  const lateSince = addDays(today, -LATE_WINDOW_DAYS);
  const rows = await listDueTasks(lateSince, tomorrow);
  let sent = 0;
  for (const row of rows) {
    const kind = dueKind(row, today, tomorrow, lateSince);
    if (!kind || !row.dueDate || !row.assigneeEmail) continue;
    const mark = dueMark(row.dueDate, kind);
    if (row.dueNotice === mark) continue;
    // Marca antes de enviar: uma falha no envio perde um lembrete, mas nunca manda o mesmo duas vezes.
    await setDueNotice(row.id, mark);
    sent += await sendNotices([dueNotice({ base: NOTICE_BASE, planId: row.planId, taskId: row.id, title: row.title, to: row.assigneeEmail, kind })], null);
  }
  return { success: true, data: { sent } };
}

// O Colabora avisa (servidor → servidor, sem sessão: pode vir do webhook do Zammad) que um chamado foi pausado ou
// finalizado. Quem tem tarefa aberta desse chamado fica sabendo, DESDE QUE o Colabora confirme que a pessoa pode
// abrir o chamado (responsável, solicitante ou gestor do setor): para os demais o estado é dado restrito.
export async function onTicketState(input: { ticketId: number; change: TicketStateChange; actorEmail: string | null }): Promise<number> {
  const rows = await listOpenTasksOfTicket(input.ticketId);
  if (rows.length === 0) return 0;
  const audience = await ticketAudienceFor(input.ticketId);
  if (!audience) return 0;
  const allowed = [audience.owner, audience.requester, ...audience.managers].filter((email): email is string => Boolean(email)).map(normalizeEmail);
  const notices = ticketStateNotices({ base: NOTICE_BASE, change: input.change, audience: allowed, tasks: rows.map((row) => ({ id: row.id, planId: row.planId, title: row.title, assigneeEmail: row.assigneeEmail })) });
  return sendNotices(notices, input.actorEmail ? normalizeEmail(input.actorEmail) : null);
}
