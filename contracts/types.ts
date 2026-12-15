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
 * O que o Colabora informa sobre um chamado quando QUEM ESTÁ VENDO é da equipe dele (responsável, agente ou gestor do
 * setor). `people` são as pessoas da equipe do setor, que podem receber tarefas. Sem acesso de equipe, o Colabora
 * devolve null.
 */
export type TicketContext = { ticket: PlanTicket; people: Person[] };

/**
 * Endereços das telas do Planner. Cada moldura passa os seus: o Colabora (/colabora/planner, /ext/colabora/app/planner)
 * ou a tela própria (/planner). Só textos (atravessa servidor → cliente). `ticketBase` null = sem link para o chamado.
 */
export type PlannerLinks = { home: string; planBase: string; ticketBase: string | null };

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
  /** O que quem está vendo pode fazer nesta tarefa (o servidor confere de novo em cada ação). */
  can: TaskPermissions;
};

export type PlanSummary = {
  id: string;
  title: string;
  ticket: PlanTicket | null;
  done: number;
  total: number;
  /** A entrega mais distante entre as tarefas (AAAA-MM-DD). */
  dueDate: string | null;
  late: number;
};

export type MyTask = TaskView & { planTitle: string; ticket: PlanTicket | null };

export type PlannerHomeData = {
  me: Person;
  myTasks: MyTask[];
  plans: PlanSummary[];
};

export type PlanDetail = {
  id: string;
  title: string;
  ticket: PlanTicket | null;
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
