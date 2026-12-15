import { boolean, date, index, integer, pgSchema, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const plannerSchema = pgSchema("planner");

// Pessoas são identificadas pelo E-MAIL (minúsculo), sem FK para auth.users: um plugin não lê o schema do core, e a
// equipe de um chamado vem do Zammad (via Colabora), que também casa as pessoas pelo e-mail. O nome é guardado junto
// para a tela não depender de outra leitura.

// Um plano. Ligado a um chamado do Colabora (ticket_id) ou avulso (null). Um chamado tem no máximo um plano. O número,
// o título e o setor do chamado são uma cópia para as listas; o chamado aberto no Colabora atualiza a cópia.
export const plans = plannerSchema.table(
  "plans",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    title: text("title").notNull(),
    ticketId: integer("ticket_id"),
    ticketNumber: text("ticket_number"),
    ticketTitle: text("ticket_title"),
    ticketGroup: text("ticket_group"),
    createdByEmail: text("created_by_email").notNull(),
    createdByName: text("created_by_name").notNull(),
    // Planner de chamado: o solicitante vê o "Plano de atendimento" (nome, etapa e progresso). Só os gestores mudam.
    showToRequester: boolean("show_to_requester").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("plans_ticket_id_key").on(table.ticketId)],
);

// Quem participa do plano (vê na área do Planner), com o papel: owner (dono: quem criou ou recebeu a posse), manager
// (gestor) ou member (membro). Quem só recebe uma tarefa NÃO entra aqui: é convidado de tarefa (shared/access.ts) e vê
// só as tarefas dele. Num planner de chamado o papel vem do chamado (Colabora); a linha serve para o planner aparecer
// na área do Planner de quem mexeu nele.
export const planMembers = plannerSchema.table(
  "plan_members",
  {
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    role: text("role").notNull().default("member"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.planId, table.email] }), index("plan_members_email_idx").on(table.email)],
);

// Uma tarefa. Etapa: todo (A fazer) | doing (Em andamento) | done (Concluída). Datas sem hora (dia do calendário).
export const tasks = plannerSchema.table(
  "tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    // Texto livre, com quebras de linha. null = sem descrição.
    description: text("description"),
    status: text("status").notNull().default("todo"),
    assigneeEmail: text("assignee_email"),
    assigneeName: text("assignee_name"),
    startDate: date("start_date", { mode: "string" }),
    dueDate: date("due_date", { mode: "string" }),
    // Chamado do Colabora a que a tarefa está ligada (id interno do Zammad). Qualquer planner pode ter tarefas de
    // chamados diferentes. Nada do chamado é copiado: título, estado e prazo são lidos em nome de quem está vendo.
    ticketId: integer("ticket_id"),
    // Fica fora do "Plano de atendimento" que o solicitante vê.
    hiddenFromRequester: boolean("hidden_from_requester").notNull().default(false),
    // Último lembrete de entrega já avisado ("<entrega>:soon" ou "<entrega>:late", shared/notices.ts): evita repetir.
    dueNotice: text("due_notice"),
    // Quem criou (e-mail). null nas tarefas antigas. O membro edita as tarefas que criou ou que estão com ele.
    createdByEmail: text("created_by_email"),
    position: integer("position").notNull().default(0),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tasks_plan_idx").on(table.planId), index("tasks_assignee_idx").on(table.assigneeEmail), index("tasks_ticket_idx").on(table.ticketId)],
);
