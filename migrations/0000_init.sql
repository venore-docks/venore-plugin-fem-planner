CREATE SCHEMA "planner";
--> statement-breakpoint
CREATE TABLE "planner"."plan_members" (
	"plan_id" text NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_members_plan_id_email_pk" PRIMARY KEY("plan_id","email")
);
--> statement-breakpoint
CREATE TABLE "planner"."plans" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"ticket_id" integer,
	"ticket_number" text,
	"ticket_title" text,
	"ticket_group" text,
	"created_by_email" text NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planner"."tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'todo' NOT NULL,
	"assignee_email" text,
	"assignee_name" text,
	"start_date" date,
	"due_date" date,
	"position" integer DEFAULT 0 NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "planner"."plan_members" ADD CONSTRAINT "plan_members_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "planner"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner"."tasks" ADD CONSTRAINT "tasks_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "planner"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plan_members_email_idx" ON "planner"."plan_members" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "plans_ticket_id_key" ON "planner"."plans" USING btree ("ticket_id");--> statement-breakpoint
CREATE INDEX "tasks_plan_idx" ON "planner"."tasks" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "tasks_assignee_idx" ON "planner"."tasks" USING btree ("assignee_email");