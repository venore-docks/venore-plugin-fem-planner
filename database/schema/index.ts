import { date, index, integer, pgSchema, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("plans_ticket_id_key").on(table.ticketId)],
);

// Quem participa do plano (vê na área do Planner): quem criou, quem recebe tarefa, quem foi adicionado e quem da equipe
// do chamado mexeu nele.
export const planMembers = plannerSchema.table(
  "plan_members",
  {
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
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
    position: integer("position").notNull().default(0),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tasks_plan_idx").on(table.planId), index("tasks_assignee_idx").on(table.assigneeEmail)],
);
