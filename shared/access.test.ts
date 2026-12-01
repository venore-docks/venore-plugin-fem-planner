import { describe, expect, it } from "vitest";
import { planAccess } from "./access";

describe("planAccess", () => {
  const members = ["marina@fem.org", "joana@fem.org"];

  it("participante sempre entra", () => {
    expect(planAccess({ memberEmails: members, viewerEmail: "joana@fem.org", hasTicket: false, ticketStaff: false })).toBe("member");
  });

  it("equipe do chamado entra em planner de chamado", () => {
    expect(planAccess({ memberEmails: members, viewerEmail: "pedro@fem.org", hasTicket: true, ticketStaff: true })).toBe("ticket-staff");
  });

  it("equipe de chamado não abre planner avulso; quem não é da equipe não abre planner de chamado", () => {
    expect(planAccess({ memberEmails: members, viewerEmail: "pedro@fem.org", hasTicket: false, ticketStaff: true })).toBe("none");
    expect(planAccess({ memberEmails: members, viewerEmail: "carlos@fem.org", hasTicket: true, ticketStaff: false })).toBe("none");
  });
});
