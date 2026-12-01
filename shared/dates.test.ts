import { describe, expect, it } from "vitest";
import { addDays, daysBetween, dueLabel, formatDay, formatWeekday, isIsoDay, todayIso } from "./dates";

describe("dates", () => {
  it("hoje é o dia em São Paulo, não em UTC", () => {
    // 02:30 UTC de 2/12 ainda é 1/12 em São Paulo (UTC-3).
    expect(todayIso(new Date("2026-12-02T02:30:00Z"))).toBe("2026-12-01");
    expect(todayIso(new Date("2026-12-02T03:30:00Z"))).toBe("2026-12-02");
  });

  it("valida AAAA-MM-DD de verdade", () => {
    expect(isIsoDay("2026-12-01")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("01/12/2026")).toBe(false);
    expect(isIsoDay(null)).toBe(false);
  });

  it("formata o dia sem o ano corrente", () => {
    expect(formatDay("2026-12-03", "2026-12-01")).toBe("03/12");
    expect(formatDay("2027-02-28", "2026-12-01")).toBe("28/02/2027");
    expect(formatWeekday("2026-12-03")).toBe("qui 03");
  });

  it("conta dias e soma dias atravessando o mês", () => {
    expect(addDays("2026-11-30", 2)).toBe("2026-12-02");
    expect(daysBetween("2026-11-30", "2026-12-02")).toBe(2);
    expect(daysBetween("2026-12-02", "2026-11-30")).toBe(-2);
  });

  it("diz quando vence ou há quanto atrasou", () => {
    expect(dueLabel("2026-12-01", "2026-12-01")).toBe("vence hoje");
    expect(dueLabel("2026-12-02", "2026-12-01")).toBe("vence amanhã");
    expect(dueLabel("2026-12-05", "2026-12-01")).toBe("vence em 4 dias");
    expect(dueLabel("2026-11-30", "2026-12-01")).toBe("atrasada há 1 dia");
    expect(dueLabel("2026-11-28", "2026-12-01")).toBe("atrasada há 3 dias");
  });
});
