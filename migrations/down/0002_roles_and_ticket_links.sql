-- Reversao manual de 0002_roles_and_ticket_links (o drizzle nao tem migration de volta). Rodar a mao, numa transacao,
-- e apagar a linha da 0002 em planner_migrations.__drizzle_migrations para o core nao a considerar aplicada.
-- Perde: papeis (todos voltam a ser participantes iguais), vinculos tarefa-chamado, "ocultar do solicitante",
-- "mostrar ao solicitante" e quem criou cada tarefa. Convidados de tarefa (responsaveis que nao participam) deixam de
-- ver o planner ate serem adicionados: o INSERT abaixo os devolve como participantes, como era antes.
BEGIN;
INSERT INTO "planner"."plan_members" ("plan_id", "email", "name")
SELECT DISTINCT ON ("plan_id", "assignee_email") "plan_id", "assignee_email", coalesce("assignee_name", "assignee_email")
FROM "planner"."tasks" WHERE "assignee_email" IS NOT NULL
ON CONFLICT ("plan_id", "email") DO NOTHING;
DROP INDEX "planner"."tasks_ticket_idx";
ALTER TABLE "planner"."tasks" DROP COLUMN "created_by_email";
ALTER TABLE "planner"."tasks" DROP COLUMN "hidden_from_requester";
ALTER TABLE "planner"."tasks" DROP COLUMN "ticket_id";
ALTER TABLE "planner"."plans" DROP COLUMN "show_to_requester";
ALTER TABLE "planner"."plan_members" DROP COLUMN "role";
COMMIT;
