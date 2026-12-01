// Quem vê e mexe num plano. Puro.
//   participante  vê o plano na área do Planner e mexe nele
//   equipe do chamado (plano ligado a chamado, Colabora diz que a pessoa é da equipe)  vê e mexe, e vira participante
//                 na primeira mudança
//   resto         não vê (a tela responde como se o plano não existisse)

export type PlanAccess = "member" | "ticket-staff" | "none";

export function planAccess(input: { memberEmails: string[]; viewerEmail: string; hasTicket: boolean; ticketStaff: boolean }): PlanAccess {
  if (input.memberEmails.includes(input.viewerEmail)) return "member";
  if (input.hasTicket && input.ticketStaff) return "ticket-staff";
  return "none";
}
