import type { Person, StoredRole, TaskStatus } from "../contracts/types";
import { ROLE_LABEL } from "./access";
import { STATUS_LABEL } from "./tasks";

// Avisos do Planner na caixa de avisos do site (sino). Puro: decide QUEM recebe e COM QUE TEXTO; o envio fica em
// shared/notify.ts. Regras que valem para todos:
//   - quem gerou o evento nunca recebe (filtrado no envio, pelo e-mail);
//   - o texto leva só o nome da TAREFA e o de quem agiu. Nunca número, título ou setor de chamado, e nunca o nome de
//     um planner de chamado (que costuma ser o título do chamado): quem recebe pode não ter acesso ao chamado;
//   - o estado de um chamado só vai para quem o Colabora confirma que pode abri-lo (`audience` em ticketStateNotices);
//   - avisos da mesma tarefa para a mesma pessoa, enquanto não lidos, viram um só (`groupKey`).

export type Notice = { to: string; title: string; body: string; url: string; groupKey: string };

const TITLE_MAX = 100;

export function quoted(title: string): string {
  return `“${title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title}”`;
}

export function taskUrl(base: string, planId: string, taskId: string): string {
  return `${base}/${planId}?tarefa=${taskId}`;
}

function taskNotice(to: string, title: string, body: string, ref: { base: string; planId: string; taskId: string }): Notice {
  return { to, title, body, url: taskUrl(ref.base, ref.planId, ref.taskId), groupKey: `task:${ref.taskId}` };
}

function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

export type TaskSnapshot = { title: string; status: TaskStatus; assigneeEmail: string | null; dueDate: string | null; description: string | null };

/**
 * Avisos de uma mudança de tarefa (ou de uma tarefa nova: `before` null).
 *   - passou a estar com alguém → "Nova tarefa para você" (vale para convidado de tarefa);
 *   - continua com a mesma pessoa e outra mudou etapa, entrega ou descrição → "Sua tarefa foi alterada";
 *   - concluída → os gestores (`managers`) ficam sabendo; se era a última aberta de um planner de chamado, também.
 */
export function taskChangeNotices(input: {
  actor: Person;
  base: string;
  planId: string;
  taskId: string;
  before: TaskSnapshot | null;
  after: TaskSnapshot;
  managers: string[];
  /** Planner de chamado em que, depois da mudança, não sobrou tarefa aberta. */
  planCompleted: boolean;
}): Notice[] {
  const { actor, before, after } = input;
  const ref = { base: input.base, planId: input.planId, taskId: input.taskId };
  const notices: Notice[] = [];
  const name = quoted(after.title);

  if (after.assigneeEmail && after.assigneeEmail !== before?.assigneeEmail) {
    notices.push(taskNotice(after.assigneeEmail, "Nova tarefa para você", `${name}, atribuída por ${actor.name}.`, ref));
  } else if (before && after.assigneeEmail) {
    const changed: string[] = [];
    if (before.status !== after.status) changed.push(`a etapa para ${STATUS_LABEL[after.status]}`);
    if (before.dueDate !== after.dueDate) changed.push("a entrega");
    if ((before.description ?? "") !== (after.description ?? "")) changed.push("a descrição");
    if (changed.length > 0) notices.push(taskNotice(after.assigneeEmail, "Sua tarefa foi alterada", `${actor.name} mudou ${joinList(changed)} de ${name}.`, ref));
  }

  if (after.status === "done" && before?.status !== "done") {
    const already = new Set(notices.map((notice) => notice.to));
    for (const manager of input.managers) {
      if (already.has(manager)) continue;
      notices.push(
        input.planCompleted
          ? { to: manager, title: "Todas as tarefas concluídas", body: `${actor.name} concluiu ${name}, a última tarefa aberta do planner.`, url: `${input.base}/${input.planId}`, groupKey: `plan:${input.planId}:done` }
          : taskNotice(manager, "Tarefa concluída", `${actor.name} concluiu ${name}.`, ref),
      );
    }
  }
  return notices;
}

/** Entrou num planner avulso, ou o papel mudou. O nome do planner avulso não é dado de chamado. */
export function memberNotice(input: { actor: Person; base: string; planId: string; planTitle: string; to: string; role: StoredRole; added: boolean }): Notice {
  const plan = quoted(input.planTitle);
  return {
    to: input.to,
    title: input.added ? "Você entrou em um planner" : "Seu papel mudou",
    body: input.added ? `${input.actor.name} adicionou você ao planner ${plan}.` : `Agora você é ${ROLE_LABEL[input.role].toLowerCase()} no planner ${plan}.`,
    url: `${input.base}/${input.planId}`,
    groupKey: `plan:${input.planId}:member`,
  };
}

export type DueKind = "soon" | "late";

/** Lembrete de entrega: "soon" = vence amanhã; "late" = venceu (até `lateWindow` dias atrás, para não desenterrar o antigo). */
export function dueKind(task: { status: string; dueDate: string | null }, today: string, tomorrow: string, lateSince: string): DueKind | null {
  if (task.status === "done" || !task.dueDate) return null;
  if (task.dueDate === tomorrow) return "soon";
  if (task.dueDate < today && task.dueDate >= lateSince) return "late";
  return null;
}

/** Marca gravada na tarefa para o mesmo lembrete não sair duas vezes; mudar a entrega zera sozinha. */
export function dueMark(dueDate: string, kind: DueKind): string {
  return `${dueDate}:${kind}`;
}

export function dueNotice(input: { base: string; planId: string; taskId: string; title: string; to: string; kind: DueKind }): Notice {
  const ref = { base: input.base, planId: input.planId, taskId: input.taskId };
  return input.kind === "soon"
    ? taskNotice(input.to, "Tarefa vence amanhã", `${quoted(input.title)} tem entrega amanhã.`, ref)
    : taskNotice(input.to, "Tarefa atrasada", `A entrega de ${quoted(input.title)} venceu.`, ref);
}

export type TicketStateChange = "paused" | "closed";

/**
 * O chamado de tarefas abertas foi pausado ou finalizado. Só recebe quem está em `audience` (e-mails que o Colabora
 * confirma que podem abrir o chamado): para os demais o estado do chamado é dado restrito.
 */
export function ticketStateNotices(input: { base: string; change: TicketStateChange; audience: string[]; tasks: { id: string; planId: string; title: string; assigneeEmail: string | null }[] }): Notice[] {
  const allowed = new Set(input.audience);
  return input.tasks.flatMap((task) => {
    if (!task.assigneeEmail || !allowed.has(task.assigneeEmail)) return [];
    const ref = { base: input.base, planId: task.planId, taskId: task.id };
    return [
      input.change === "paused"
        ? taskNotice(task.assigneeEmail, "Chamado em pausa", `O chamado da sua tarefa ${quoted(task.title)} entrou em pausa.`, ref)
        : taskNotice(task.assigneeEmail, "Chamado finalizado", `O chamado da sua tarefa ${quoted(task.title)} foi finalizado e a tarefa segue aberta.`, ref),
    ];
  });
}

/** Tira quem gerou o evento e avisos repetidos para a mesma pessoa e grupo. */
export function deliverable(notices: Notice[], actorEmail: string | null): Notice[] {
  const seen = new Set<string>();
  return notices.filter((notice) => {
    if (!notice.to || notice.to === actorEmail) return false;
    const key = `${notice.to}|${notice.groupKey}|${notice.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
