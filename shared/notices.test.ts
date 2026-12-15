import { describe, expect, it } from "vitest";
import { deliverable, dueKind, dueMark, dueNotice, memberNotice, taskChangeNotices, ticketStateNotices, type TaskSnapshot } from "./notices";

const actor = { email: "ana@fem.test", name: "Ana" };
const snap = (extra: Partial<TaskSnapshot> = {}): TaskSnapshot => ({ title: "Trocar lâmpadas", status: "todo", assigneeEmail: "bia@fem.test", dueDate: null, description: null, ...extra });
const base = { actor, base: "/planner", planId: "p1", taskId: "t1", managers: [] as string[], planCompleted: false };

describe("taskChangeNotices", () => {
  it("tarefa nova ou passada para alguém: avisa quem recebeu, com link direto", () => {
    const created = taskChangeNotices({ ...base, before: null, after: snap() });
    expect(created).toEqual([{ to: "bia@fem.test", title: "Nova tarefa para você", body: "“Trocar lâmpadas”, atribuída por Ana.", url: "/planner/p1?tarefa=t1", groupKey: "task:t1" }]);
    const moved = taskChangeNotices({ ...base, before: snap(), after: snap({ assigneeEmail: "caio@fem.test" }) });
    expect(moved.map((notice) => notice.to)).toEqual(["caio@fem.test"]);
  });

  it("etapa, entrega e descrição mudadas por outra pessoa: um aviso só", () => {
    const [notice] = taskChangeNotices({ ...base, before: snap(), after: snap({ status: "doing", dueDate: "2026-12-20", description: "x" }) });
    expect(notice).toMatchObject({ to: "bia@fem.test", title: "Sua tarefa foi alterada", body: "Ana mudou a etapa para Em andamento, a entrega e a descrição de “Trocar lâmpadas”." });
  });

  it("mudança que não interessa (só o nome) ou tarefa sem responsável: nada", () => {
    expect(taskChangeNotices({ ...base, before: snap(), after: snap({ title: "Outro nome" }) })).toEqual([]);
    expect(taskChangeNotices({ ...base, before: snap({ assigneeEmail: null }), after: snap({ assigneeEmail: null, status: "doing" }) })).toEqual([]);
  });

  it("concluída: os gestores ficam sabendo; a última do planner de chamado muda o aviso", () => {
    const done = taskChangeNotices({ ...base, managers: ["dono@fem.test"], before: snap({ status: "doing" }), after: snap({ status: "done" }) });
    expect(done.map((notice) => [notice.to, notice.title])).toEqual([
      ["bia@fem.test", "Sua tarefa foi alterada"],
      ["dono@fem.test", "Tarefa concluída"],
    ]);
    const last = taskChangeNotices({ ...base, managers: ["dono@fem.test"], planCompleted: true, before: snap({ status: "doing" }), after: snap({ status: "done" }) });
    expect(last[1]).toMatchObject({ title: "Todas as tarefas concluídas", url: "/planner/p1", groupKey: "plan:p1:done" });
  });

  it("gestor que também é o responsável não recebe dois avisos", () => {
    const done = taskChangeNotices({ ...base, managers: ["bia@fem.test"], before: snap({ status: "doing" }), after: snap({ status: "done" }) });
    expect(done).toHaveLength(1);
  });

  it("nenhum texto leva dado de chamado", () => {
    const all = [
      ...taskChangeNotices({ ...base, managers: ["dono@fem.test"], planCompleted: true, before: snap({ status: "doing" }), after: snap({ status: "done" }) }),
      ...ticketStateNotices({ base: "/planner", change: "paused", audience: ["bia@fem.test"], tasks: [{ id: "t1", planId: "p1", title: "Trocar lâmpadas", assigneeEmail: "bia@fem.test" }] }),
    ];
    for (const notice of all) expect(`${notice.title} ${notice.body}`).not.toMatch(/#\d|\d{4,}/);
  });
});

describe("deliverable", () => {
  it("quem gerou o evento não recebe; repetidos saem", () => {
    const notices = taskChangeNotices({ ...base, managers: ["ana@fem.test", "dono@fem.test"], before: snap({ status: "doing" }), after: snap({ status: "done" }) });
    expect(deliverable([...notices, ...notices], "ana@fem.test").map((notice) => notice.to)).toEqual(["bia@fem.test", "dono@fem.test"]);
    expect(deliverable(taskChangeNotices({ ...base, before: null, after: snap({ assigneeEmail: "ana@fem.test" }) }), "ana@fem.test")).toEqual([]);
  });
});

describe("lembretes de entrega", () => {
  const days = ["2026-12-15", "2026-12-16", "2026-12-12"] as const;
  it("vence amanhã, venceu há pouco, e o resto fica de fora", () => {
    expect(dueKind({ status: "todo", dueDate: "2026-12-16" }, ...days)).toBe("soon");
    expect(dueKind({ status: "doing", dueDate: "2026-12-14" }, ...days)).toBe("late");
    expect(dueKind({ status: "doing", dueDate: "2026-12-15" }, ...days)).toBeNull();
    expect(dueKind({ status: "doing", dueDate: "2026-11-01" }, ...days)).toBeNull();
    expect(dueKind({ status: "done", dueDate: "2026-12-14" }, ...days)).toBeNull();
    expect(dueKind({ status: "todo", dueDate: null }, ...days)).toBeNull();
  });

  it("a marca muda com a entrega e com o tipo", () => {
    expect(dueMark("2026-12-16", "soon")).not.toBe(dueMark("2026-12-16", "late"));
    expect(dueNotice({ base: "/planner", planId: "p1", taskId: "t1", title: "X", to: "bia@fem.test", kind: "late" })).toMatchObject({ title: "Tarefa atrasada", groupKey: "task:t1" });
  });
});

describe("ticketStateNotices", () => {
  const tasks = [
    { id: "t1", planId: "p1", title: "A", assigneeEmail: "bia@fem.test" },
    { id: "t2", planId: "p2", title: "B", assigneeEmail: "fora@fem.test" },
    { id: "t3", planId: "p2", title: "C", assigneeEmail: null },
  ];
  it("só quem pode abrir o chamado fica sabendo do estado dele", () => {
    const notices = ticketStateNotices({ base: "/planner", change: "closed", audience: ["bia@fem.test"], tasks });
    expect(notices.map((notice) => notice.to)).toEqual(["bia@fem.test"]);
    expect(notices[0].title).toBe("Chamado finalizado");
    expect(ticketStateNotices({ base: "/planner", change: "paused", audience: [], tasks })).toEqual([]);
  });
});

describe("memberNotice", () => {
  it("entrada e mudança de papel", () => {
    const common = { actor, base: "/planner", planId: "p1", planTitle: "Reforma", to: "bia@fem.test" };
    expect(memberNotice({ ...common, role: "member", added: true }).body).toBe("Ana adicionou você ao planner “Reforma”.");
    expect(memberNotice({ ...common, role: "manager", added: false })).toMatchObject({ title: "Seu papel mudou", body: "Agora você é gestor no planner “Reforma”." });
  });
});
