import { describe, expect, it } from "vitest";
import { requesterPlanOf, requesterTaskState } from "./requester-plan";

const row = (id: string, extra: Partial<{ status: string; ticketId: number | null; hiddenFromRequester: boolean; position: number }> = {}) => ({
  id,
  title: `Tarefa ${id}`,
  status: "todo",
  ticketId: null,
  hiddenFromRequester: false,
  position: 0,
  ...extra,
});

describe("plano de atendimento do solicitante", () => {
  it("não existe com a chave desligada nem em planner avulso", () => {
    expect(requesterPlanOf({ ticketId: 7, showToRequester: false }, [row("a")])).toBeNull();
    expect(requesterPlanOf({ ticketId: null, showToRequester: true }, [row("a")])).toBeNull();
  });

  it("leva só nome e etapa, na ordem do planner, com o progresso", () => {
    const plan = requesterPlanOf({ ticketId: 7, showToRequester: true }, [row("b", { position: 2, status: "done" }), row("a", { position: 1, status: "doing" })]);
    expect(plan).toEqual({
      tasks: [
        { id: "a", title: "Tarefa a", status: "doing" },
        { id: "b", title: "Tarefa b", status: "done" },
      ],
      done: 1,
      total: 2,
    });
  });

  it("tarefa oculta e tarefa de outro chamado ficam de fora, e fora da conta", () => {
    const plan = requesterPlanOf({ ticketId: 7, showToRequester: true }, [row("a"), row("b", { hiddenFromRequester: true, status: "done" }), row("c", { ticketId: 9, status: "done" }), row("d", { ticketId: 7 })]);
    expect(plan?.tasks.map((task) => task.id)).toEqual(["a", "d"]);
    expect(plan).toMatchObject({ done: 0, total: 2 });
  });

  it("tarefa de outro chamado nunca aparece, com ou sem a marca", () => {
    expect(requesterTaskState({ ticketId: 9, hiddenFromRequester: false }, 7)).toBe("other-ticket");
    expect(requesterTaskState({ ticketId: 9, hiddenFromRequester: true }, 7)).toBe("other-ticket");
    expect(requesterTaskState({ ticketId: 7, hiddenFromRequester: true }, 7)).toBe("hidden");
    expect(requesterTaskState({ ticketId: null, hiddenFromRequester: false }, 7)).toBe("shown");
  });
});
