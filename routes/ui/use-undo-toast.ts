"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { changeTaskAction, type PlannerActionResult } from "../actions";
import type { TaskUndo } from "../../features/save-task/service";

// Mudança de tarefa sem confirmação (regra de design do core: executa direto e oferece "Desfazer" no aviso). O
// `router.refresh()` roda na mesma transição do botão, para ele seguir ocupado até a tela atualizar.
export function useTaskChange() {
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  function undo(previous: TaskUndo) {
    startTransition(async () => {
      const result = await changeTaskAction(previous);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Mudança desfeita.");
      startTransition(() => router.refresh());
    });
  }

  function run(action: () => Promise<PlannerActionResult<TaskUndo>>, message: string, onDone?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onDone?.();
      toast.success(message, { action: { label: "Desfazer", onClick: () => undo(result.data) } });
      startTransition(() => router.refresh());
    });
  }

  return { busy, run, startTransition, router };
}
