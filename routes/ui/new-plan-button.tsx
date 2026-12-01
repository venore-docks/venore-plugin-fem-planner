"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input } from "@venore/plugin-sdk/ui";
import { createPlanAction } from "../actions";

// "Novo plano" (avulso), no canto do título da área do Planner: pede o nome e abre o plano criado.
export function NewPlanButton({ planBase }: { planBase: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, startTransition] = useTransition();

  function create(form: FormData) {
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    startTransition(async () => {
      const result = await createPlanAction({ title });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      startTransition(() => router.push(`${planBase}/${result.data.planId}`));
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="size-4" aria-hidden />
          Novo planner
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form action={create} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Novo planner</DialogTitle>
            <DialogDescription>Um planner avulso, fora de chamado. Para planejar um chamado, crie o planner dentro dele.</DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Nome</span>
            <Input name="title" required maxLength={200} placeholder="Ex.: Calendário de manutenção 2027" autoFocus />
          </label>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? "Criando…" : "Criar planner"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
