"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setRequesterVisibilityAction } from "../actions";

// "Mostrar ao solicitante": liga o "Plano de atendimento" na tela do solicitante do chamado (só leitura: nome da
// tarefa, etapa e progresso). Só dono e gestores veem a chave; o servidor confere de novo. Sem confirmação: muda na
// hora e o aviso oferece "Desfazer". A mudança fica no Histórico do chamado.
export function RequesterToggle({ planId, shown }: { planId: string; shown: boolean }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  function set(next: boolean, undoable: boolean) {
    startTransition(async () => {
      const result = await setRequesterVisibilityAction({ planId, shown: next });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const message = next ? "O solicitante passa a ver o plano de atendimento." : "O solicitante não vê mais o plano de atendimento.";
      toast.success(undoable ? message : "Mudança desfeita.", undoable ? { action: { label: "Desfazer", onClick: () => set(!next, false) } } : undefined);
      startTransition(() => router.refresh());
    });
  }

  return (
    <label className="flex min-h-9 cursor-pointer items-start gap-2.5 text-sm text-foreground">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={shown} disabled={busy} onChange={(event) => set(event.target.checked, true)} />
      <span>
        Mostrar ao solicitante
        <span className="block text-xs text-muted-foreground">
          {shown ? "O solicitante vê o nome, a etapa e o progresso das tarefas, sem poder mudar nada." : "O solicitante do chamado não vê este planner."}
        </span>
      </span>
    </label>
  );
}
