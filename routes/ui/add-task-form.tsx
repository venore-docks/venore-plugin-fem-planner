"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input } from "@venore/plugin-sdk/ui";
import { addTaskAction } from "../actions";

// "Nova tarefa": só o nome; responsável e datas no detalhe da tarefa. O campo fica pronto para a próxima.
export function AddTaskForm({ planId }: { planId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, startTransition] = useTransition();

  function add(form: FormData) {
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    startTransition(async () => {
      const result = await addTaskAction({ planId, title });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (input.current) input.current.value = "";
      input.current?.focus();
      startTransition(() => router.refresh());
    });
  }

  return (
    <form action={add} className="flex gap-2">
      <Input ref={input} name="title" placeholder="Nova tarefa" aria-label="Nova tarefa" maxLength={200} className="min-w-0 flex-1" />
      <Button type="submit" variant="outline" disabled={busy}>
        {busy ? "Adicionando…" : "Adicionar"}
      </Button>
    </form>
  );
}
