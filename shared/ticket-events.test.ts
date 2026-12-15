import { describe, expect, it } from "vitest";
import { taskChangeEvents } from "./ticket-events";

const base = { title: "Trocar lâmpadas", planTicketId: null };

describe("taskChangeEvents", () => {
  it("ligar e desligar um chamado", () => {
    expect(taskChangeEvents({ ...base, before: { ticketId: null, status: "todo" }, after: { ticketId: 7, status: "todo" } })).toEqual([{ ticketId: 7, text: "tarefa ligada: “Trocar lâmpadas”" }]);
    expect(taskChangeEvents({ ...base, before: { ticketId: 7, status: "todo" }, after: { ticketId: null, status: "todo" } })).toEqual([{ ticketId: 7, text: "tarefa desligada: “Trocar lâmpadas”" }]);
  });

  it("trocar de chamado registra nos dois", () => {
    const events = taskChangeEvents({ ...base, before: { ticketId: 7, status: "todo" }, after: { ticketId: 9, status: "todo" } });
    expect(events.map((event) => [event.ticketId, event.text.split(":")[0]])).toEqual([[7, "tarefa desligada"], [9, "tarefa ligada"]]);
  });

  it("concluir e reabrir, no chamado da tarefa ou no do planner", () => {
    expect(taskChangeEvents({ ...base, before: { ticketId: 7, status: "doing" }, after: { ticketId: 7, status: "done" } })).toEqual([{ ticketId: 7, text: "tarefa concluída: “Trocar lâmpadas”" }]);
    expect(taskChangeEvents({ ...base, planTicketId: 3, before: { ticketId: null, status: "done" }, after: { ticketId: null, status: "doing" } })).toEqual([{ ticketId: 3, text: "tarefa reaberta: “Trocar lâmpadas”" }]);
  });

  it("o vínculo próprio da tarefa vale mais que o chamado do planner", () => {
    expect(taskChangeEvents({ ...base, planTicketId: 3, before: { ticketId: 7, status: "todo" }, after: { ticketId: 7, status: "done" } })[0].ticketId).toBe(7);
  });

  it("sem chamado, ou mudança que não interessa ao chamado: nada", () => {
    expect(taskChangeEvents({ ...base, before: { ticketId: null, status: "todo" }, after: { ticketId: null, status: "done" } })).toEqual([]);
    expect(taskChangeEvents({ ...base, planTicketId: 3, before: { ticketId: null, status: "todo" }, after: { ticketId: null, status: "doing" } })).toEqual([]);
  });

  it("títulos longos são cortados", () => {
    const [event] = taskChangeEvents({ title: "a".repeat(300), planTicketId: 3, before: { ticketId: null, status: "todo" }, after: { ticketId: null, status: "done" } });
    expect(event.text.length).toBeLessThan(150);
  });
});
