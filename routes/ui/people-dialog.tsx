"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, Input } from "@venore/plugin-sdk/ui";
import type { Member, Person, PlanPermissions } from "../../contracts/types";
import { ROLE_LABEL, canRemoveMember, type PlanRole } from "../../shared/access";
import { addPlanMemberAction, changeMemberRoleAction, giveOwnershipAction, removePlanMemberAction, searchPeopleAction, type PlannerActionResult } from "../actions";

const LINK = "rounded-sm text-xs text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
const SELECT = "h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// Pessoas de um planner avulso: quem participa e com que papel. O dono muda papéis e passa a posse; dono e gestor
// convidam e tiram pessoas; o membro só consulta. Selects nativos (regra dos diálogos). Tirar alguém e passar a posse
// pedem um segundo clique: mexem no acesso de outra pessoa.
export function PeopleDialog({ planId, members, me, role, can }: { planId: string; members: Member[]; me: string; role: PlanRole; can: PlanPermissions }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [busy, startChange] = useTransition();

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

  function run<T>(action: () => Promise<PlannerActionResult<T>>, message: (data: T) => string) {
    startChange(async () => {
      const result = await action();
      setConfirm(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(message(result.data));
      startChange(() => router.refresh());
    });
  }

  // Segundo clique: a primeira vez só arma a confirmação daquela ação.
  function twice(key: string, action: () => void) {
    if (confirm !== key) {
      setConfirm(key);
      return;
    }
    action();
  }

  const memberEmails = members.map((member) => member.email);
  const visible = results.filter((person) => !memberEmails.includes(person.email));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setConfirm(null);
        setQuery("");
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          {can.managePeople ? "Gerenciar pessoas" : "Ver pessoas"}
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pessoas do planner</DialogTitle>
          <DialogDescription>
            Dono, gestores e membros veem o planner inteiro. Quem só recebe uma tarefa, sem estar nesta lista, vê apenas as tarefas que estão com ele.
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-1">
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {members.map((member) => {
              const removable = can.managePeople && canRemoveMember(role, member.role);
              const editable = can.manageRoles && member.role !== "owner";
              return (
                <li key={member.email} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {member.name}
                      {member.email === me && <span className="font-normal text-muted-foreground"> (você)</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{member.email}</span>
                  </span>
                  {editable ? (
                    <select
                      aria-label={`Papel de ${member.name}`}
                      className={SELECT}
                      value={member.role}
                      disabled={busy}
                      onChange={(event) => {
                        const next = event.target.value === "manager" ? "manager" : "member";
                        run(() => changeMemberRoleAction({ planId, email: member.email, role: next }), () => `${member.name} agora é ${ROLE_LABEL[next].toLowerCase()}.`);
                      }}
                    >
                      <option value="member">{ROLE_LABEL.member}</option>
                      <option value="manager">{ROLE_LABEL.manager}</option>
                    </select>
                  ) : (
                    <span className="text-xs text-muted-foreground">{ROLE_LABEL[member.role]}</span>
                  )}
                  {(editable || removable) && (
                    <span className="flex w-full flex-wrap gap-x-3 gap-y-1 sm:w-auto">
                      {editable && (
                        <button
                          type="button"
                          disabled={busy}
                          className={confirm === `own:${member.email}` ? "rounded-sm text-xs font-medium text-destructive hover:underline" : LINK}
                          onClick={() => twice(`own:${member.email}`, () => run(() => giveOwnershipAction({ planId, email: member.email }), (person) => `${person.name} agora é o dono. Você ficou como gestor.`))}
                        >
                          {confirm === `own:${member.email}` ? "Clique de novo para passar a posse" : "Tornar dono"}
                        </button>
                      )}
                      {removable && (
                        <button
                          type="button"
                          disabled={busy}
                          className={confirm === `out:${member.email}` ? "rounded-sm text-xs font-medium text-destructive hover:underline" : LINK}
                          onClick={() => twice(`out:${member.email}`, () => run(() => removePlanMemberAction({ planId, email: member.email }), (person) => `${person.name} saiu do planner.`))}
                        >
                          {confirm === `out:${member.email}` ? "Clique de novo para tirar" : "Tirar"}
                        </button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {can.managePeople && (
            <div className="space-y-2">
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Convidar: nome ou e-mail" aria-label="Procurar pessoa para convidar" />
              {query.trim().length >= 2 && (
                <ul className="divide-y overflow-hidden rounded-lg border bg-card" aria-busy={searching}>
                  {visible.length === 0 ? (
                    <li className="px-4 py-3 text-sm text-muted-foreground">{searching ? "Procurando…" : "Ninguém encontrado."}</li>
                  ) : (
                    visible.map((person) => (
                      <li key={person.email}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setQuery("");
                            run(() => addPlanMemberAction({ planId, email: person.email }), (added) => `${added.name} agora participa do planner, como membro.`);
                          }}
                          className="flex w-full flex-col items-start px-4 py-2.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                        >
                          <span className="text-sm font-medium text-foreground">{person.name}</span>
                          <span className="text-xs text-muted-foreground">{person.email}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
