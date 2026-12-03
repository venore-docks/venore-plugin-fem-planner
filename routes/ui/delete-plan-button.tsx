"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deletePlanAction } from "../actions";

// "Excluir planner": não tem volta (as tarefas vão junto), então pede um segundo clique, como "Excluir tarefa". Na
// página do planner volta para `redirectTo`; no chamado, só atualiza a tela (a seção volta a oferecer "Criar planner").
export function DeletePlanButton({ planId, taskCount, redirectTo, onDeleted }: { planId: string; taskCount: number; redirectTo?: string; onDeleted?: () => void }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, startTransition] = useTransition();

  function remove() {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    startTransition(async () => {
      const result = await deletePlanAction({ planId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onDeleted?.();
      toast.success("Planner excluído.");
      startTransition(() => (redirectTo ? router.push(redirectTo) : router.refresh()));
    });
  }

  const warning = taskCount === 0 ? "Clique de novo para excluir" : `Clique de novo para excluir o planner e ${taskCount === 1 ? "a tarefa" : `as ${taskCount} tarefas`}`;
  return (
    <button
      type="button"
      onClick={remove}
      onBlur={() => setConfirm(false)}
      disabled={busy}
      className={
        confirm
          ? "rounded-sm text-sm font-medium text-destructive hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          : "rounded-sm text-sm text-muted-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      }
    >
      {busy ? "Excluindo…" : confirm ? warning : "Excluir planner"}
    </button>
  );
}
