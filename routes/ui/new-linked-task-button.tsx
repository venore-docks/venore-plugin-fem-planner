"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListPlus } from "lucide-react";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input } from "@venore/plugin-sdk/ui";
import type { Person } from "../../contracts/types";
import { TITLE_MAX } from "../../shared/tasks";
import { addTaskAction, removeTaskAction } from "../actions";

const SELECT = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export type AddablePlanOption = { planId: string; title: string; people: Person[] };

// "Nova tarefa em um planner meu", no card do chamado: cria a tarefa num planner avulso de quem está vendo, já ligada a
// este chamado. Entrega sugerida: o prazo do chamado. Sem confirmação: o aviso oferece "Desfazer" (apaga a tarefa). O
// servidor confere o papel no planner, a pessoa escolhida e o acesso de quem age ao chamado.
export function NewLinkedTaskButton({
  ticketId,
  ticketLabel,
  deadline,
  plans,
  team,
  me,
}: {
  ticketId: number;
  /** "#37219 Título", para sugerir o nome da tarefa. */
  ticketLabel: string;
  deadline: string | null;
  plans: AddablePlanOption[];
  /** A equipe do chamado (pode receber a tarefa). */
  team: Person[];
  /** Quem está vendo ("Eu", o responsável sugerido). */
  me: Person;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState("");
  const [busy, startTransition] = useTransition();
  const people = plans.find((plan) => plan.planId === planId)?.people ?? [];
  const teamOutside = team.filter((person) => person.email !== me.email && !people.some((member) => member.email === person.email));

  function undo(taskId: string) {
    startTransition(async () => {
      const result = await removeTaskAction({ taskId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Tarefa apagada.");
      startTransition(() => router.refresh());
    });
  }

  function create(form: FormData) {
    const title = String(form.get("title") ?? "").trim();
    const chosenPlan = String(form.get("planId") ?? "");
    if (!title || !chosenPlan) return;
    const who = String(form.get("assignee") ?? "");
    const due = String(form.get("dueDate") ?? "");
    const planTitle = plans.find((plan) => plan.planId === chosenPlan)?.title ?? "";
    startTransition(async () => {
      const result = await addTaskAction({
        planId: chosenPlan,
        title,
        ticketId,
        dueDate: due || null,
        assigneeEmail: who,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      toast.success(`Tarefa criada em “${planTitle}”.`, { action: { label: "Desfazer", onClick: () => undo(result.data.taskId) } });
      startTransition(() => router.refresh());
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          <ListPlus className="size-4" aria-hidden />
          Nova tarefa em um planner meu
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form action={create} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Nova tarefa em um planner seu</DialogTitle>
            <DialogDescription>A tarefa já nasce ligada a este chamado e mostra o estado e o prazo dele.</DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Planner</span>
            <select name="planId" required className={SELECT} value={planId} onChange={(event) => setPlanId(event.target.value)}>
              <option value="" disabled>
                Escolha o planner
              </option>
              {plans.map((plan) => (
                <option key={plan.planId} value={plan.planId}>
                  {plan.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Tarefa</span>
            <Input name="title" required maxLength={TITLE_MAX} defaultValue={ticketLabel} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Responsável</span>
              <select name="assignee" className={SELECT} defaultValue={me.email}>
                <option value={me.email}>Eu</option>
                <option value="">Ninguém ainda</option>
                {people.length > 0 && (
                  <optgroup label="Pessoas do planner">
                    {people.map((person) => (
                      <option key={person.email} value={person.email}>
                        {person.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {teamOutside.length > 0 && (
                  <optgroup label="Equipe do chamado">
                    {teamOutside.map((person) => (
                      <option key={person.email} value={person.email}>
                        {person.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Entrega</span>
              <Input name="dueDate" type="date" defaultValue={deadline ?? ""} />
              {deadline && <span className="block text-xs text-muted-foreground">Prazo do chamado.</span>}
            </label>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy || !planId}>
              {busy ? "Criando…" : "Criar tarefa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
