ALTER TABLE "planner"."plan_members" ADD COLUMN "role" text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "planner"."plans" ADD COLUMN "show_to_requester" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planner"."tasks" ADD COLUMN "ticket_id" integer;--> statement-breakpoint
ALTER TABLE "planner"."tasks" ADD COLUMN "hidden_from_requester" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "planner"."tasks" ADD COLUMN "created_by_email" text;--> statement-breakpoint
CREATE INDEX "tasks_ticket_idx" ON "planner"."tasks" USING btree ("ticket_id");--> statement-breakpoint
-- Papeis: quem criou o planner vira dono (entra como participante se por algum motivo nao estava). Os demais
-- participantes continuam como membros (o padrao da coluna).
INSERT INTO "planner"."plan_members" ("plan_id", "email", "name", "role")
SELECT "id", "created_by_email", "created_by_name", 'owner' FROM "planner"."plans"
ON CONFLICT ("plan_id", "email") DO UPDATE SET "role" = 'owner';
