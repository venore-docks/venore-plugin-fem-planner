// Datas do Planner: dias do calendário (AAAA-MM-DD), sem hora, no fuso de São Paulo. Puro: servidor e navegador.

const TIME_ZONE = "America/Sao_Paulo";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const DAY_PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });

/** Hoje em São Paulo, como AAAA-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return DAY_PARTS.format(now);
}

export function isIsoDay(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** "03/12" (o ano só quando não é o de `today`). */
export function formatDay(iso: string, today: string = todayIso()): string {
  const [year, month, day] = iso.split("-");
  return year === today.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

/** "qui 03" — cabeçalho do cronograma. */
export function formatWeekday(iso: string): string {
  const name = WEEKDAY.format(new Date(`${iso}T00:00:00Z`)).replace(".", "");
  return `${name} ${iso.slice(8, 10)}`;
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Dias corridos de `from` até `to` (negativo se `to` vem antes). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** "vence hoje", "vence amanhã", "vence em 3 dias", "atrasada há 2 dias". */
export function dueLabel(due: string, today: string = todayIso()): string {
  const diff = daysBetween(today, due);
  if (diff === 0) return "vence hoje";
  if (diff === 1) return "vence amanhã";
  if (diff > 1) return `vence em ${diff} dias`;
  return diff === -1 ? "atrasada há 1 dia" : `atrasada há ${-diff} dias`;
}
