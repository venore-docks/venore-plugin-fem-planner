// Tipos públicos do Planner (também os que o Colabora usa ao renderizar as telas do Planner na moldura dele).

import type { PlanPermissions, PlanRole, StoredRole, TaskPermissions } from "../shared/access";

export type { PlanPermissions, PlanRole, StoredRole, TaskPermissions };

export type TaskStatus = "todo" | "doing" | "done";

/** Uma pessoa, identificada pelo e-mail (minúsculo). */
export type Person = { email: string; name: string };

/** Participante de um planner, com o papel guardado. */
export type Member = Person & { role: StoredRole };

/** Cópia do chamado do Colabora a que o plano está ligado. */
export type PlanTicket = { id: number; number: string; title: string; group: string };

/**
 * Um chamado que QUEM ESTÁ VENDO pode abrir no Colabora, lido em nome dela a cada tela (nunca guardado). Um chamado
 * que a pessoa não pode abrir simplesmente não chega: a tela mostra "Chamado restrito".
 */
export type TicketInfo = {
  id: number;
  number: string;
  title: string;
  group: string;
  /** `step` é o passo do fluxo do Colabora (ex.: "em_pausa"); null fora do fluxo. */
  state: { label: string; step: string | null; closed: boolean };
  owner: Person | null;
  /** Prazo de entrega do chamado, AAAA-MM-DD; null = sem prazo. */
  deadline: string | null;
  mode: "agent" | "customer";
};

/** Resultado da busca de chamados do campo "Chamado" (só o que a pessoa pode abrir). */
export type TicketHit = { id: number; number: string; title: string; group: string; stateLabel: string; closed: boolean };

/**
 * O que o Colabora informa sobre um chamado quando QUEM ESTÁ VENDO é da equipe dele (responsável ou gestor do setor).
 * `people` são as pessoas da equipe do setor, que podem receber tarefas. `info` traz estado, responsável e prazo
 * (ausente num Colabora anterior à v1.49). Sem acesso de equipe, o Colabora devolve null.
 */
export type TicketContext = { ticket: PlanTicket; people: Person[]; info?: TicketInfo };

/**
 * Endereços das telas do Planner. Cada moldura passa os seus: o Colabora (/colabora/planner, /ext/colabora/app/planner)
 * ou a tela própria (/planner). Só textos (atravessa servidor → cliente). `ticketBase` null = sem link para o chamado.
 */
export type PlannerLinks = { home: string; planBase: string; ticketBase: string | null };

/**
 * O chamado de uma tarefa: o ligado nela (`linked`) ou, sem vínculo próprio, o do planner de chamado. `info` null =
 * quem está vendo não pode abrir o chamado ("Chamado restrito"): nem número, nem título.
 */
export type TaskTicket = { linked: boolean; info: TicketInfo | null };

export type TaskView = {
  id: string;
  planId: string;
  title: string;
  /** Texto livre (com quebras de linha); null = sem descrição. */
  description: string | null;
  status: TaskStatus;
  assignee: Person | null;
  /** AAAA-MM-DD */
  startDate: string | null;
  /** AAAA-MM-DD */
  dueDate: string | null;
  /** Não concluída e com entrega antes de hoje. */
  late: boolean;
  position: number;
  ticket: TaskTicket | null;
  /**
   * Num planner de chamado, como a tarefa fica para o solicitante (shared/requester-plan.ts) e se quem vê pode mudar.
   * null = planner avulso, ou quem vê não é gestor.
   */
  requester: { state: "shown" | "hidden" | "other-ticket"; canChange: boolean } | null;
  /** Divergências entre a tarefa e o chamado (shared/ticket-sync.ts). Vazio sem chamado ou com chamado restrito. */
  warnings: string[];
  /** O que quem está vendo pode fazer nesta tarefa (o servidor confere de novo em cada ação). */
  can: TaskPermissions;
};

export type PlanSummary = {
  id: string;
  title: string;
  /** O chamado do planner, só se quem vê pode abri-lo. */
  ticket: PlanTicket | null;
  ticketInfo: TicketInfo | null;
  done: number;
  total: number;
  /** A entrega mais distante entre as tarefas (AAAA-MM-DD). */
  dueDate: string | null;
  late: number;
};

export type MyTask = TaskView & { planTitle: string };

export type PlannerHomeData = {
  me: Person;
  myTasks: MyTask[];
  plans: PlanSummary[];
};

export type PlanDetail = {
  id: string;
  title: string;
  /** O chamado do planner, só se quem vê pode abri-lo (senão null e `ticketRestricted`). */
  ticket: PlanTicket | null;
  /** Estado, responsável e prazo do chamado do planner. */
  ticketInfo: TicketInfo | null;
  /** Planner de um chamado que quem vê não pode abrir: o nome do planner também fica oculto. */
  ticketRestricted: boolean;
  /** "Mostrar ao solicitante": o plano de atendimento aparece na tela do solicitante do chamado. */
  showToRequester: boolean;
  createdBy: Person;
  /** O papel de quem está vendo. O convidado de tarefa recebe só as tarefas dele, sem pessoas. */
  role: Exclude<PlanRole, "none">;
  can: PlanPermissions;
  me: Person;
  members: Member[];
  /** Quem aparece na lista de responsáveis: participantes + equipe do chamado. */
  people: Person[];
  tasks: TaskView[];
  done: number;
  total: number;
  dueDate: string | null;
  today: string;
};
