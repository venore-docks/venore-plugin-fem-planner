// Detecção dos vínculos MANUAIS entre tarefa e chamado, feitos antes de existir o campo "Chamado": o número no começo
// do nome ("#37219 Ajustar…") e/ou a linha "Chamado: /colabora/chamado/37219" na descrição. Puro: só propõe; quem
// aplica é scripts/detect-ticket-links.ts, depois da aprovação.

export type TicketRef = { kind: "number"; value: string } | { kind: "id"; value: number };

const TITLE_NUMBER = /^\s*#\s*(\d{3,10})\b/;
// "Chamado: <endereço>" numa linha; o endereço pode vir com domínio. "/chamado/id/<n>" traz o id interno; "/chamado/<n>",
// o número do chamado.
const DESCRIPTION_LINE = /^\s*chamado\s*:\s*(\S+)/i;
const TICKET_PATH = /\/chamado\/(id\/)?(\d{1,10})(?:[/?#]|$)/;

export function refFromTitle(title: string): TicketRef | null {
  const match = TITLE_NUMBER.exec(title);
  return match ? { kind: "number", value: match[1] } : null;
}

export function refsFromDescription(description: string | null): TicketRef[] {
  if (!description) return [];
  const refs: TicketRef[] = [];
  for (const line of description.split(/\r?\n/)) {
    const address = DESCRIPTION_LINE.exec(line)?.[1];
    const match = address ? TICKET_PATH.exec(address) : null;
    if (match) refs.push(match[1] ? { kind: "id", value: Number(match[2]) } : { kind: "number", value: match[2] });
  }
  return refs;
}

export type Detection =
  | { outcome: "none" }
  | { outcome: "already"; ticketId: number }
  | { outcome: "unresolved"; refs: string[]; sources: string[] }
  | { outcome: "conflict"; ticketIds: number[]; sources: string[] }
  | { outcome: "link"; ticketId: number; number: string | null; sources: string[] };

function label(ref: TicketRef): string {
  return ref.kind === "number" ? `#${ref.value}` : `id ${ref.value}`;
}

/**
 * O que propor para uma tarefa. `idOfNumber` converte número de chamado em id (null = não achou).
 *   already     a tarefa já tem chamado ligado: nada a fazer
 *   link        uma referência, ou várias que dão no MESMO chamado
 *   conflict    nome e descrição apontam para chamados diferentes: alguém decide à mão
 *   unresolved  alguma referência não virou chamado (número inexistente): alguém confere
 */
export function detectLink(task: { title: string; description: string | null; ticketId: number | null }, idOfNumber: (number: string) => number | null): Detection {
  if (task.ticketId !== null) return { outcome: "already", ticketId: task.ticketId };
  const found: { ref: TicketRef; source: string }[] = [];
  const fromTitle = refFromTitle(task.title);
  if (fromTitle) found.push({ ref: fromTitle, source: "nome" });
  for (const ref of refsFromDescription(task.description)) found.push({ ref, source: "descrição" });
  if (found.length === 0) return { outcome: "none" };

  const sources = [...new Set(found.map((item) => item.source))];
  const resolved = found.map((item) => ({ ...item, ticketId: item.ref.kind === "id" ? item.ref.value : idOfNumber(item.ref.value) }));
  const missing = resolved.filter((item) => item.ticketId === null);
  if (missing.length > 0) return { outcome: "unresolved", refs: [...new Set(missing.map((item) => label(item.ref)))], sources };
  const ticketIds = [...new Set(resolved.map((item) => item.ticketId as number))];
  if (ticketIds.length > 1) return { outcome: "conflict", ticketIds, sources };
  const numbered = found.find((item) => item.ref.kind === "number");
  return { outcome: "link", ticketId: ticketIds[0], number: numbered && numbered.ref.kind === "number" ? numbered.ref.value : null, sources };
}

/** Números de chamado citados numa lista de tarefas (para converter todos de uma vez). */
export function numbersIn(tasks: { title: string; description: string | null }[]): string[] {
  const numbers = new Set<string>();
  for (const task of tasks) {
    for (const ref of [refFromTitle(task.title), ...refsFromDescription(task.description)]) if (ref?.kind === "number") numbers.add(ref.value);
  }
  return [...numbers];
}
