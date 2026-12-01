import type { Person, TaskStatus, TaskView } from "../contracts/types";
import { addDays, daysBetween } from "./dates";

// Regras das tarefas. Puro: servidor e navegador.

export const TASK_STATUSES: TaskStatus[] = ["todo", "doing", "done"];

export const STATUS_LABEL: Record<TaskStatus, string> = { todo: "A fazer", doing: "Em andamento", done: "Concluída" };

/** Seções da visão "Por etapa" (plural, como títulos). */
export const STAGES: { key: TaskStatus; label: string; hint: string }[] = [
  { key: "todo", label: "A fazer", hint: "ainda não começou" },
  { key: "doing", label: "Em andamento", hint: "alguém está fazendo" },
  { key: "done", label: "Concluídas", hint: "entregues" },
];

export function isTaskStatus(value: unknown): value is TaskStatus {
  return value === "todo" || value === "doing" || value === "done";
}

/** A ação única de cada linha: A fazer → Iniciar → Em andamento → Concluir → Concluída (sem ação). */
export function nextStatus(status: TaskStatus): TaskStatus | null {
  if (status === "todo") return "doing";
  if (status === "doing") return "done";
  return null;
}

export function advanceLabel(status: TaskStatus): string | null {
  if (status === "todo") return "Iniciar";
  if (status === "doing") return "Concluir";
  return null;
}

export function isLate(status: TaskStatus, dueDate: string | null, today: string): boolean {
  return status !== "done" && dueDate !== null && dueDate < today;
}

export const TITLE_MAX = 200;

/** Título limpo (espaços juntados) ou null se vazio. */
export function cleanTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const title = value.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX);
  return title.length > 0 ? title : null;
}

export const DESCRIPTION_MAX = 4000;

/** Descrição limpa: mantém as quebras de linha (no máximo uma linha em branco seguida), tira espaços nas pontas. "" = sem descrição. */
export function cleanDescription(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, DESCRIPTION_MAX);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Junta listas de pessoas sem repetir e-mail (vale o primeiro nome visto), em ordem alfabética. */
export function mergePeople(...lists: Person[][]): Person[] {
  const byEmail = new Map<string, Person>();
  for (const person of lists.flat()) {
    const email = normalizeEmail(person.email);
    if (email && !byEmail.has(email)) byEmail.set(email, { email, name: person.name || email });
  }
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** Ordem dentro de uma etapa: atrasadas e entrega mais próxima primeiro, sem data no fim, depois a ordem de criação. */
export function sortTasks<T extends Pick<TaskView, "dueDate" | "position">>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    return a.position - b.position;
  });
}

export function progress(list: Pick<TaskView, "status">[]): { done: number; total: number; percent: number } {
  const total = list.length;
  const done = list.filter((task) => task.status === "done").length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** A entrega mais distante (a "entrega final" do plano). */
export function finalDue(list: Pick<TaskView, "dueDate">[]): string | null {
  return list.reduce<string | null>((max, task) => (task.dueDate && (max === null || task.dueDate > max) ? task.dueDate : max), null);
}

export type GanttBar = { id: string; from: number; to: number };
export type Gantt = { days: string[]; bars: GanttBar[]; undated: string[] };

export const GANTT_MAX_DAYS = 42;

/**
 * Cronograma: uma coluna por dia, de hoje (ou da data mais antiga, se for antes) até a entrega mais distante, no máximo
 * GANTT_MAX_DAYS colunas. Cada tarefa com data vira uma barra de `start ?? due` até `due ?? start`, cortada na janela.
 * Sem data nenhuma, fica de fora (em `undated`).
 */
export function buildGantt(list: Pick<TaskView, "id" | "startDate" | "dueDate">[], today: string): Gantt {
  const dated = list.filter((task) => task.startDate || task.dueDate);
  const undated = list.filter((task) => !task.startDate && !task.dueDate).map((task) => task.id);
  if (dated.length === 0) return { days: [], bars: [], undated };
  const starts = dated.map((task) => (task.startDate ?? task.dueDate) as string);
  const ends = dated.map((task) => (task.dueDate ?? task.startDate) as string);
  const first = [today, ...starts].sort()[0];
  const last = ends.sort().at(-1) as string;
  const length = Math.min(Math.max(daysBetween(first, last) + 1, 7), GANTT_MAX_DAYS);
  const days = Array.from({ length }, (_, index) => addDays(first, index));
  const bars = dated.flatMap((task) => {
    let start = task.startDate ?? (task.dueDate as string);
    let end = task.dueDate ?? (task.startDate as string);
    if (end < start) [start, end] = [end, start];
    const from = Math.max(daysBetween(first, start), 0);
    const to = Math.min(daysBetween(first, end), length - 1);
    return from > length - 1 || to < 0 ? [] : [{ id: task.id, from, to }];
  });
  return { days, bars, undated };
}
