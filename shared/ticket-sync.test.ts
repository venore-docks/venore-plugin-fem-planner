import { describe, expect, it } from "vitest";
import type { TicketInfo } from "../contracts/types";
import { deadlineOverdue, syncWarnings, ticketLine } from "./ticket-sync";

const TODAY = "2026-12-15";

function info(extra: Partial<TicketInfo> = {}): TicketInfo {
  return {
    id: 7,
    number: "37203",
    title: "Trocar lâmpadas",
    group: "Manutenção",
    state: { label: "Em andamento", step: "em_andamento", closed: false },
    owner: { email: "adoniran@fem.org", name: "Adoniran Bail" },
    deadline: null,
    mode: "agent",
    ...extra,
  };
}

const PAUSED = { label: "Em pausa", step: "em_pausa", closed: false };
const mine = { status: "doing" as const, assigneeEmail: "adoniran@fem.org", assigneeName: "Adoniran Bail", dueDate: null };

describe("syncWarnings", () => {
  it("tudo alinhado: nenhum aviso", () => {
    expect(syncWarnings(mine, info(), TODAY)).toEqual([]);
  });

  it("chamado em pausa e tarefa em andamento", () => {
    expect(syncWarnings(mine, info({ state: PAUSED }), TODAY).map((warning) => warning.text)).toEqual(["O chamado está em pausa. Retome no chamado."]);
  });

  it("chamado em pausa e tarefa a fazer: o estado aparece na linha, sem aviso de pausa", () => {
    expect(syncWarnings({ ...mine, status: "todo" }, info({ state: PAUSED }), TODAY)).toEqual([]);
  });

  it("caso do #37217: em pausa com o Adoniran, tarefa a fazer e sem responsável", () => {
    const warnings = syncWarnings({ status: "todo", assigneeEmail: null, dueDate: null }, info({ state: PAUSED }), TODAY);
    expect(warnings).toEqual([{ kind: "owner", text: "O chamado está com Adoniran e a tarefa está sem responsável." }]);
  });

  it("responsável do chamado diferente do da tarefa", () => {
    const warnings = syncWarnings({ ...mine, assigneeEmail: "ana@fem.org", assigneeName: "Ana Souza" }, info(), TODAY);
    expect(warnings[0]).toEqual({ kind: "owner", text: "O chamado está com Adoniran e a tarefa com Ana." });
  });

  it("chamado sem responsável não diverge de quem está com a tarefa", () => {
    expect(syncWarnings(mine, info({ owner: null }), TODAY)).toEqual([]);
  });

  it("caso do #37203: prazo do chamado vencido em 09/12", () => {
    const warnings = syncWarnings(mine, info({ state: PAUSED, deadline: "2026-12-09" }), TODAY);
    expect(warnings.map((warning) => warning.kind)).toEqual(["paused", "deadline-overdue"]);
    expect(warnings[1].text).toBe("O prazo do chamado venceu em 09/12.");
  });

  it("entrega da tarefa depois do prazo do chamado", () => {
    const warnings = syncWarnings({ ...mine, dueDate: "2026-12-22" }, info({ deadline: "2026-12-20" }), TODAY);
    expect(warnings).toEqual([{ kind: "past-deadline", text: "A entrega passa do prazo do chamado (20/12)." }]);
  });

  it("chamado finalizado com tarefa aberta: só esse aviso", () => {
    const closed = info({ state: { label: "Finalizado", step: "finalizado", closed: true }, deadline: "2026-12-01", owner: { email: "outra@fem.org", name: "Outra" } });
    expect(syncWarnings(mine, closed, TODAY)).toEqual([{ kind: "closed", text: "O chamado está finalizado e a tarefa segue aberta." }]);
  });

  it("tarefa concluída nunca diverge", () => {
    expect(syncWarnings({ ...mine, status: "done", assigneeEmail: null }, info({ state: PAUSED, deadline: "2026-12-01" }), TODAY)).toEqual([]);
  });
});

describe("deadlineOverdue e ticketLine", () => {
  it("vencido só com chamado aberto e prazo antes de hoje", () => {
    expect(deadlineOverdue(info({ deadline: "2026-12-14" }), TODAY)).toBe(true);
    expect(deadlineOverdue(info({ deadline: TODAY }), TODAY)).toBe(false);
    expect(deadlineOverdue(info({ deadline: "2026-12-01", state: { label: "Finalizado", step: "finalizado", closed: true } }), TODAY)).toBe(false);
  });

  it("monta a linha do chamado", () => {
    expect(ticketLine(info({ state: PAUSED, deadline: "2026-12-09" }), TODAY)).toBe("#37203 · Em pausa · prazo 09/12");
    expect(ticketLine(info(), TODAY)).toBe("#37203 · Em andamento");
  });
});
