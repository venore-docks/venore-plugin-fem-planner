import { describe, expect, it } from "vitest";
import { canRemoveMember, planPermissions, planRole, seesWholePlan, taskPermissions } from "./access";

describe("planRole", () => {
  it("planner avulso: vale o papel guardado", () => {
    expect(planRole({ storedRole: "owner", hasTicket: false, ticketStaff: false, hasAssignedTask: false })).toBe("owner");
    expect(planRole({ storedRole: "manager", hasTicket: false, ticketStaff: false, hasAssignedTask: true })).toBe("manager");
    expect(planRole({ storedRole: "member", hasTicket: false, ticketStaff: false, hasAssignedTask: false })).toBe("member");
  });

  it("planner avulso: quem recebe tarefa sem participar é convidado, não membro", () => {
    expect(planRole({ storedRole: null, hasTicket: false, ticketStaff: false, hasAssignedTask: true })).toBe("guest");
    expect(planRole({ storedRole: null, hasTicket: false, ticketStaff: false, hasAssignedTask: false })).toBe("none");
  });

  it("planner avulso: ser da equipe de um chamado não abre nada", () => {
    expect(planRole({ storedRole: null, hasTicket: false, ticketStaff: true, hasAssignedTask: false })).toBe("none");
  });

  it("planner de chamado: a equipe do chamado é gestora; quem criou segue dono enquanto for da equipe", () => {
    expect(planRole({ storedRole: null, hasTicket: true, ticketStaff: true, hasAssignedTask: false })).toBe("manager");
    expect(planRole({ storedRole: "member", hasTicket: true, ticketStaff: true, hasAssignedTask: false })).toBe("manager");
    expect(planRole({ storedRole: "owner", hasTicket: true, ticketStaff: true, hasAssignedTask: false })).toBe("owner");
  });

  it("planner de chamado: sem acesso ao chamado, a linha de participante não vale (realocação tira o acesso)", () => {
    expect(planRole({ storedRole: "owner", hasTicket: true, ticketStaff: false, hasAssignedTask: false })).toBe("none");
    expect(planRole({ storedRole: "member", hasTicket: true, ticketStaff: false, hasAssignedTask: true })).toBe("guest");
  });
});

describe("planPermissions", () => {
  it("só o dono exclui; gestor convida mas não muda papéis", () => {
    expect(planPermissions("owner", false)).toEqual({ addTask: true, managePeople: true, manageRoles: true, deletePlan: true, requesterView: false });
    expect(planPermissions("manager", false)).toEqual({ addTask: true, managePeople: true, manageRoles: false, deletePlan: false, requesterView: false });
    expect(planPermissions("member", false)).toEqual({ addTask: true, managePeople: false, manageRoles: false, deletePlan: false, requesterView: false });
    expect(planPermissions("guest", false)).toEqual({ addTask: false, managePeople: false, manageRoles: false, deletePlan: false, requesterView: false });
  });

  it("planner de chamado: as pessoas vêm do chamado", () => {
    expect(planPermissions("owner", true)).toMatchObject({ managePeople: false, manageRoles: false, deletePlan: true, requesterView: true });
    expect(planPermissions("manager", true).requesterView).toBe(true);
    expect(planPermissions("member", true).requesterView).toBe(false);
    expect(planPermissions("guest", true).requesterView).toBe(false);
    expect(planPermissions("manager", true)).toMatchObject({ managePeople: false, deletePlan: false });
  });

  it("convidado não vê o planner inteiro", () => {
    expect(seesWholePlan("member")).toBe(true);
    expect(seesWholePlan("guest")).toBe(false);
    expect(seesWholePlan("none")).toBe(false);
  });
});

describe("taskPermissions", () => {
  const other = { isAssignee: false, isCreator: false };

  it("dono e gestor fazem tudo em qualquer tarefa", () => {
    expect(taskPermissions("owner", other)).toEqual({ view: true, edit: true, describe: true, advance: true, remove: true });
    expect(taskPermissions("manager", other)).toEqual({ view: true, edit: true, describe: true, advance: true, remove: true });
  });

  it("membro vê tudo e muda a etapa de qualquer tarefa, mas só edita as dele", () => {
    expect(taskPermissions("member", other)).toEqual({ view: true, edit: false, describe: false, advance: true, remove: false });
    expect(taskPermissions("member", { isAssignee: true, isCreator: false }).edit).toBe(true);
    expect(taskPermissions("member", { isAssignee: false, isCreator: true }).remove).toBe(true);
  });

  it("convidado: só a tarefa dele, etapa e descrição", () => {
    expect(taskPermissions("guest", { isAssignee: true, isCreator: false })).toEqual({ view: true, edit: false, describe: true, advance: true, remove: false });
    expect(taskPermissions("guest", other).view).toBe(false);
    expect(taskPermissions("guest", { isAssignee: false, isCreator: true }).view).toBe(false);
  });

  it("sem papel, nada", () => {
    expect(taskPermissions("none", { isAssignee: true, isCreator: true })).toEqual({ view: false, edit: false, describe: false, advance: false, remove: false });
  });
});

describe("canRemoveMember", () => {
  it("ninguém tira o dono; gestor só tira membro", () => {
    expect(canRemoveMember("owner", "owner")).toBe(false);
    expect(canRemoveMember("owner", "manager")).toBe(true);
    expect(canRemoveMember("manager", "manager")).toBe(false);
    expect(canRemoveMember("manager", "member")).toBe(true);
    expect(canRemoveMember("member", "member")).toBe(false);
  });
});
