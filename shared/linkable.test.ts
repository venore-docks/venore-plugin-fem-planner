import { describe, expect, it } from "vitest";
import { linkableTasks, type LinkableTaskInput } from "./linkable";

const ME = "eu@fem.edu.br";

function task(over: Partial<LinkableTaskInput>): LinkableTaskInput {
  return { id: "t", planId: "p1", title: "Tarefa", status: "todo", ticketId: null, assigneeEmail: null, createdByEmail: null, dueDate: null, position: 0, ...over };
}

describe("linkableTasks", () => {
  it("lista as tarefas abertas e sem chamado de um planner avulso em que a pessoa é gestora, na ordem do planner", () => {
    const groups = linkableTasks(ME, [{ id: "p1", title: "Correções", ticketId: null, role: "manager" }], [
      task({ id: "b", title: "B", position: 2 }),
      task({ id: "a", title: "A", position: 1, dueDate: "2026-12-20" }),
      task({ id: "feita", status: "done" }),
      task({ id: "ligada", ticketId: 37203 }),
    ]);
    expect(groups).toEqual([{ planId: "p1", planTitle: "Correções", tasks: [{ id: "a", title: "A", dueDate: "2026-12-20" }, { id: "b", title: "B", dueDate: null }] }]);
  });

  it("para o membro, só as tarefas que estão com ele ou que ele criou", () => {
    const groups = linkableTasks(ME, [{ id: "p1", title: "Correções", ticketId: null, role: "member" }], [
      task({ id: "minha", assigneeEmail: ME }),
      task({ id: "criei", createdByEmail: ME }),
      task({ id: "outra", assigneeEmail: "outra@fem.edu.br" }),
    ]);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(["minha", "criei"]);
  });

  it("ignora planners de chamado, papéis desconhecidos e planners sem tarefa elegível", () => {
    const groups = linkableTasks(
      ME,
      [
        { id: "p1", title: "Do chamado", ticketId: 37219, role: "owner" },
        { id: "p2", title: "Estranho", ticketId: null, role: "guest" },
        { id: "p3", title: "Vazio", ticketId: null, role: "owner" },
      ],
      [task({ planId: "p1" }), task({ planId: "p2" }), task({ planId: "p3", status: "done" })],
    );
    expect(groups).toEqual([]);
  });
});
