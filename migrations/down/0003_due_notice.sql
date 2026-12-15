-- Reversao manual de 0003_due_notice (o drizzle nao tem migration de volta). Rodar a mao e apagar a linha da 0003 em
-- planner_migrations.__drizzle_migrations. Perde so a marca de lembrete ja enviado (os lembretes sairiam de novo).
ALTER TABLE "planner"."tasks" DROP COLUMN "due_notice";
