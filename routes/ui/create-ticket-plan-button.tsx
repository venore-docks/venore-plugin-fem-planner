"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@venore/plugin-sdk/ui";
import { createPlanAction } from "../actions";

// "Criar planner do chamado" (a ação principal do card do chamado): o nome é o do chamado (dá para mudar depois). O
// bloco do planner aparece no lugar do card.
export function CreateTicketPlanButton({ ticketId }: { ticketId: number }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() =>
        startTransition(async () => {
          const result = await createPlanAction({ ticketId });
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          startTransition(() => router.refresh());
        })
      }
    >
      <Plus className="size-4" aria-hidden />
      {busy ? "Criando…" : "Criar planner do chamado"}
    </Button>
  );
}
