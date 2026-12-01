"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, Input } from "@venore/plugin-sdk/ui";
import type { Person } from "../../contracts/types";
import { addPlanMemberAction, searchPeopleAction } from "../actions";

// "Adicionar pessoa": procura contas do portal por nome ou e-mail. Quem entra passa a ver o plano e pode receber tarefa.
export function AddMemberDialog({ planId, memberEmails }: { planId: string; memberEmails: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [searching, startSearch] = useTransition();
  const [adding, startAdd] = useTransition();

  // Busca 300 ms depois da última tecla. Com menos de 2 letras a lista nem aparece (o resultado antigo fica escondido).
  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(() => {
      startSearch(async () => {
        const result = await searchPeopleAction({ query });
        setResults(result.ok ? result.data : []);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  function add(person: Person) {
    startAdd(async () => {
      const result = await addPlanMemberAction({ planId, email: person.email });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${result.data.name} agora participa do planner.`);
      setOpen(false);
      setQuery("");
      startAdd(() => router.refresh());
    });
  }

  const visible = results.filter((person) => !memberEmails.includes(person.email));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          Adicionar pessoa
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar pessoa</DialogTitle>
          <DialogDescription>Quem entra vê o planner na área do Planner e pode receber tarefas.</DialogDescription>
        </DialogHeader>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou e-mail" aria-label="Procurar pessoa" autoFocus />
        {query.trim().length >= 2 && (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card" aria-busy={searching}>
            {visible.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted-foreground">{searching ? "Procurando…" : "Ninguém encontrado."}</li>
            ) : (
              visible.map((person) => (
                <li key={person.email}>
                  <button
                    type="button"
                    disabled={adding}
                    onClick={() => add(person)}
                    className="flex w-full flex-col items-start px-4 py-2.5 text-start hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                  >
                    <span className="text-sm font-medium text-foreground">{person.name}</span>
                    <span className="text-xs text-muted-foreground">{person.email}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
