"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@venore/plugin-sdk/ui";
import type { LinkableGroup } from "../../shared/linkable";
import { changeTaskAction } from "../actions";
import { useTaskChange } from "./use-undo-toast";

const SELECT = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// "Vincular tarefa existente", no card do chamado: liga a este chamado uma tarefa que já existe num planner de quem está vendo (a lista
// vem de shared/linkable.ts). Sem confirmação: liga na hora e o aviso oferece "Desfazer". O servidor confere de novo a
// tarefa (papel) e o chamado (acesso de quem age no Colabora); sem entrega, a tarefa recebe o prazo do chamado.
export function LinkTaskButton({ ticketId, groups }: { ticketId: number; groups: LinkableGroup[] }) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useTaskChange();

  function link(form: FormData) {
    const taskId = String(form.get("taskId") ?? "");
    if (!taskId) return;
    run(() => changeTaskAction({ taskId, changes: { ticketId } }), "Tarefa ligada a este chamado.", () => setOpen(false));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          <Link2 className="size-4" aria-hidden />
          Vincular tarefa existente
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form action={link} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Vincular tarefa existente</DialogTitle>
            <DialogDescription>
              Uma tarefa dos seus planners passa a mostrar o estado e o prazo deste chamado. Sem entrega definida, ela recebe o prazo do chamado.
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Tarefa</span>
            <select name="taskId" required className={SELECT} defaultValue="">
              <option value="" disabled>
                Escolha uma tarefa
              </option>
              {groups.map((group) => (
                <optgroup key={group.planId} label={group.planTitle}>
                  {group.tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? "Vinculando…" : "Vincular"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
