"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Textarea } from "@venore/plugin-sdk/ui";
import type { Person, TaskStatus, TaskView } from "../../contracts/types";
import type { TaskChanges } from "../../features/save-task/service";
import { DESCRIPTION_MAX, STATUS_LABEL, TASK_STATUSES, cleanDescription } from "../../shared/tasks";
import { changeTaskAction, removeTaskAction } from "../actions";
import { useTaskChange } from "./use-undo-toast";

const FIELD = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// Detalhe da tarefa: o título e os metadados da linha abrem este diálogo. Selects nativos (o Select do Radix dentro de
// Dialog consome o primeiro clique no botão seguinte). Salvar manda só o que mudou e oferece "Desfazer". Excluir pede
// um segundo clique, porque não tem volta.
export function TaskDialog({ task, people, planLabel, children }: { task: TaskView; people: Person[]; planLabel?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, run, startTransition, router } = useTaskChange();
  // O responsável atual entra na lista mesmo se saiu da equipe.
  const options = task.assignee && !people.some((person) => person.email === task.assignee?.email) ? [...people, task.assignee] : people;

  function save(form: FormData) {
    const changes: TaskChanges = {};
    const title = String(form.get("title") ?? "").trim();
    const status = String(form.get("status")) as TaskStatus;
    const assigneeEmail = String(form.get("assignee") ?? "");
    const startDate = String(form.get("startDate") ?? "") || null;
    const dueDate = String(form.get("dueDate") ?? "") || null;
    const description = cleanDescription(String(form.get("description") ?? ""));
    if (title !== task.title) changes.title = title;
    if (description !== (task.description ?? "")) changes.description = description;
    if (status !== task.status) changes.status = status;
    if (assigneeEmail !== (task.assignee?.email ?? "")) changes.assigneeEmail = assigneeEmail;
    if (startDate !== task.startDate) changes.startDate = startDate;
    if (dueDate !== task.dueDate) changes.dueDate = dueDate;
    if (Object.keys(changes).length === 0) {
      setOpen(false);
      return;
    }
    run(() => changeTaskAction({ taskId: task.id, changes }), "Tarefa salva.", () => setOpen(false));
  }

  function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    startTransition(async () => {
      const result = await removeTaskAction({ taskId: task.id });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      toast.success("Tarefa excluída.");
      startTransition(() => router.refresh());
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setConfirmDelete(false);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form action={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Tarefa</DialogTitle>
            {planLabel && <DialogDescription>{planLabel}</DialogDescription>}
          </DialogHeader>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Nome</span>
            <Input name="title" defaultValue={task.title} required maxLength={200} />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Descrição</span>
            <Textarea
              name="description"
              defaultValue={task.description ?? ""}
              rows={4}
              maxLength={DESCRIPTION_MAX}
              placeholder="O que precisa ser feito, links, observações…"
              className="max-h-64 min-h-24"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Etapa</span>
              <select name="status" defaultValue={task.status} className={FIELD}>
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Responsável</span>
              <select name="assignee" defaultValue={task.assignee?.email ?? ""} className={FIELD}>
                <option value="">Sem responsável</option>
                {options.map((person) => (
                  <option key={person.email} value={person.email}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Início</span>
              <input type="date" name="startDate" defaultValue={task.startDate ?? ""} className={FIELD} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Entrega</span>
              <input type="date" name="dueDate" defaultValue={task.dueDate ?? ""} className={FIELD} />
            </label>
          </div>
          <DialogFooter className="items-center gap-2 sm:justify-between">
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className={confirmDelete ? "text-sm font-medium text-destructive hover:underline" : "text-sm text-muted-foreground hover:underline"}
            >
              {confirmDelete ? "Clique de novo para excluir" : "Excluir tarefa"}
            </button>
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
