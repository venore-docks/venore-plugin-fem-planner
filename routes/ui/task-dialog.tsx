"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Textarea } from "@venore/plugin-sdk/ui";
import type { Person, TaskStatus, TaskView, TicketHit } from "../../contracts/types";
import type { TaskChanges } from "../../features/save-task/service";
import { DESCRIPTION_MAX, STATUS_LABEL, TASK_STATUSES, cleanDescription } from "../../shared/tasks";
import { RESTRICTED_LABEL } from "../../shared/ticket-sync";
import { changeTaskAction, removeTaskAction, searchPeopleAction, searchTicketsAction } from "../actions";
import { useTaskChange } from "./use-undo-toast";

const FIELD =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

const OTHER = "__other";

const LINK = "rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

// Campo "Chamado": o chamado ligado à tarefa e a busca para ligar outro. A busca é a do Colabora, em nome de quem está
// logado: só aparecem os chamados que a pessoa pode abrir, e o servidor confere de novo ao salvar. `choice`:
// undefined = como está salvo; null = desligar; um resultado = ligar a ele.
function TicketField({ task, choice, onChoose }: { task: TaskView; choice: TicketHit | null | undefined; onChoose: (next: TicketHit | null | undefined) => void }) {
  const [term, setTerm] = useState("");
  const [hits, setHits] = useState<TicketHit[]>([]);
  const [searching, startSearch] = useTransition();
  const linked = task.ticket?.linked ? task.ticket : null;
  const inherited = task.ticket && !task.ticket.linked ? task.ticket : null;

  useEffect(() => {
    if (term.trim().length < 2) return;
    const timer = setTimeout(() => {
      startSearch(async () => {
        const result = await searchTicketsAction({ term });
        setHits(result.ok ? result.data : []);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  const current =
    choice !== undefined
      ? choice
        ? `#${choice.number} ${choice.title} · ${choice.stateLabel}`
        : null
      : linked
        ? linked.info
          ? `#${linked.info.number} ${linked.info.title} · ${linked.info.state.label}`
          : RESTRICTED_LABEL
        : null;

  return (
    <div className="space-y-1.5 text-sm">
      <span className="text-muted-foreground">Chamado</span>
      {current ? (
        <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border px-3 py-2">
          <span className="min-w-0 break-words text-foreground">{current}</span>
          {task.can.edit && (
            <button type="button" className={LINK} onClick={() => onChoose(null)}>
              Desligar
            </button>
          )}
        </p>
      ) : (
        <>
          {inherited && <p className="text-xs text-muted-foreground">{inherited.info ? `Segue o chamado do planner (#${inherited.info.number}).` : "Segue o chamado do planner."}</p>}
          {task.can.edit ? (
            <>
              <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Ligar a um chamado: número ou título" aria-label="Procurar chamado" />
              {term.trim().length >= 2 && (
                <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border bg-card" aria-busy={searching}>
                  {hits.length === 0 ? (
                    <li className="px-4 py-3 text-sm text-muted-foreground">{searching ? "Procurando…" : "Nenhum chamado que você possa abrir."}</li>
                  ) : (
                    hits.map((hit) => (
                      <li key={hit.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onChoose(hit);
                            setTerm("");
                          }}
                          className="flex w-full flex-col items-start px-4 py-2.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                        >
                          <span className="text-sm font-medium text-foreground">
                            #{hit.number} {hit.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {hit.group} · {hit.stateLabel}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </>
          ) : (
            !inherited && <p className="text-xs text-muted-foreground">Sem chamado ligado.</p>
          )}
        </>
      )}
      {choice !== undefined && task.can.edit && (
        <button type="button" className={LINK} onClick={() => onChoose(undefined)}>
          Voltar ao que estava
        </button>
      )}
    </div>
  );
}

// Detalhe da tarefa: o título e os metadados da linha abrem este diálogo. Selects nativos (o Select do Radix dentro de
// Dialog consome o primeiro clique no botão seguinte). Salvar manda só o que mudou e oferece "Desfazer". Excluir pede
// um segundo clique, porque não tem volta. Cada campo segue `task.can` (o servidor confere de novo): quem não pode
// editar vê o campo travado. O responsável pode ser alguém de fora do planner ("Outra pessoa do portal…"): essa pessoa
// vira convidada de tarefa e vê só as tarefas dela.
export function TaskDialog({ task, people, planLabel, children }: { task: TaskView; people: Person[]; planLabel?: string; children: ReactNode }) {
  // Link direto de um aviso ("?tarefa=<id>"): a tarefa já abre.
  const linked = useSearchParams().get("tarefa") === task.id;
  const [open, setOpen] = useState(linked);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [assignee, setAssignee] = useState(task.assignee?.email ?? "");
  const [outsider, setOutsider] = useState<Person | null>(null);
  const [query, setQuery] = useState("");
  const [ticketChoice, setTicketChoice] = useState<TicketHit | null | undefined>(undefined);
  const [results, setResults] = useState<Person[]>([]);
  const [searching, startSearch] = useTransition();
  const { busy, run, startTransition, router } = useTaskChange();
  const { can } = task;

  // O responsável atual entra na lista mesmo se não participa (convidado) ou saiu da equipe; idem a pessoa de fora
  // recém-escolhida.
  const options = [...people];
  for (const extra of [task.assignee, outsider]) if (extra && !options.some((person) => person.email === extra.email)) options.push(extra);
  const isGuest = assignee !== "" && assignee !== OTHER && !people.some((person) => person.email === assignee);

  useEffect(() => {
    if (assignee !== OTHER || query.trim().length < 2) return;
    const timer = setTimeout(() => {
      startSearch(async () => {
        const result = await searchPeopleAction({ query });
        setResults(result.ok ? result.data : []);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [assignee, query]);

  function save(form: FormData) {
    const changes: TaskChanges = {};
    if (can.edit) {
      const title = String(form.get("title") ?? "").trim();
      const startDate = String(form.get("startDate") ?? "") || null;
      const dueDate = String(form.get("dueDate") ?? "") || null;
      if (assignee === OTHER) {
        toast.error("Escolha a pessoa na lista, ou volte o responsável.");
        return;
      }
      if (title !== task.title) changes.title = title;
      if (assignee !== (task.assignee?.email ?? "")) changes.assigneeEmail = assignee;
      if (startDate !== task.startDate) changes.startDate = startDate;
      if (dueDate !== task.dueDate) changes.dueDate = dueDate;
      const linkedId = task.ticket?.linked ? (task.ticket.info?.id ?? null) : null;
      if (ticketChoice === null && task.ticket?.linked) changes.ticketId = null;
      if (ticketChoice && ticketChoice.id !== linkedId) changes.ticketId = ticketChoice.id;
    }
    if (can.describe) {
      const description = cleanDescription(String(form.get("description") ?? ""));
      if (description !== (task.description ?? "")) changes.description = description;
    }
    if (can.advance) {
      const status = String(form.get("status")) as TaskStatus;
      if (status !== task.status) changes.status = status;
    }
    if (task.requester?.canChange && task.requester.state !== "other-ticket") {
      const hidden = form.get("hiddenFromRequester") === "on";
      if (hidden !== (task.requester.state === "hidden")) changes.hiddenFromRequester = hidden;
    }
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
        // Ao abrir, o formulário volta ao que está salvo NESTA tarefa (nada digitado antes sobra).
        setAssignee(task.assignee?.email ?? "");
        setOutsider(null);
        setQuery("");
        setTicketChoice(undefined);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        {/* key: o formulário é sempre o desta tarefa; autoComplete off: o navegador não repõe texto de outro formulário. */}
        <form key={task.id} action={save} autoComplete="off" className="space-y-4">
          <DialogHeader>
            <DialogTitle>Tarefa</DialogTitle>
            {planLabel && <DialogDescription>{planLabel}</DialogDescription>}
          </DialogHeader>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Nome</span>
            <Input name="title" defaultValue={task.title} required maxLength={200} disabled={!can.edit} />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Descrição</span>
            <Textarea
              name="description"
              defaultValue={task.description ?? ""}
              rows={4}
              maxLength={DESCRIPTION_MAX}
              placeholder={can.describe ? "O que precisa ser feito, links, observações…" : "Sem descrição."}
              className="max-h-64 min-h-24"
              disabled={!can.describe}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Etapa</span>
              <select name="status" defaultValue={task.status} className={FIELD} disabled={!can.advance}>
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Responsável</span>
              <select value={assignee} onChange={(event) => setAssignee(event.target.value)} className={FIELD} disabled={!can.edit}>
                <option value="">Sem responsável</option>
                {options.map((person) => (
                  <option key={person.email} value={person.email}>
                    {person.name}
                  </option>
                ))}
                {can.edit && <option value={OTHER}>Outra pessoa do portal…</option>}
              </select>
            </label>
            {assignee === OTHER && (
              <div className="space-y-2 sm:col-span-2">
                <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome ou e-mail" aria-label="Procurar pessoa do portal" autoFocus />
                {query.trim().length >= 2 && (
                  <ul className="divide-y overflow-hidden rounded-lg border bg-card" aria-busy={searching}>
                    {results.length === 0 ? (
                      <li className="px-4 py-3 text-sm text-muted-foreground">{searching ? "Procurando…" : "Ninguém encontrado."}</li>
                    ) : (
                      results.map((person) => (
                        <li key={person.email}>
                          <button
                            type="button"
                            onClick={() => {
                              setOutsider(person);
                              setAssignee(person.email);
                              setQuery("");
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
            {isGuest && can.edit && <p className="text-xs text-muted-foreground sm:col-span-2">Essa pessoa não participa do planner: vai ver só as tarefas que estiverem com ela.</p>}
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Início</span>
              <input type="date" name="startDate" defaultValue={task.startDate ?? ""} className={FIELD} disabled={!can.edit} />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted-foreground">Entrega</span>
              <input type="date" name="dueDate" defaultValue={task.dueDate ?? ""} className={FIELD} disabled={!can.edit} />
            </label>
          </div>
          <TicketField task={task} choice={ticketChoice} onChoose={setTicketChoice} />
          {task.requester?.canChange &&
            (task.requester.state === "other-ticket" ? (
              <p className="text-xs text-muted-foreground">Ligada a outro chamado: o solicitante deste chamado nunca vê esta tarefa.</p>
            ) : (
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
                <input type="checkbox" name="hiddenFromRequester" defaultChecked={task.requester.state === "hidden"} className="mt-0.5 size-4 shrink-0" />
                <span>
                  Ocultar do solicitante
                  <span className="block text-xs text-muted-foreground">Vale quando o planner está com “Mostrar ao solicitante” ligado.</span>
                </span>
              </label>
            ))}
          {task.warnings.length > 0 && (
            <ul className="space-y-1 rounded-md border border-warning/40 p-3 text-xs text-warning" role="status">
              {task.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          {!can.edit && (
            <p className="text-xs text-muted-foreground">{can.describe ? "Nesta tarefa você pode mudar a etapa e a descrição." : "Você pode mudar a etapa. O resto é de quem criou a tarefa, do responsável ou dos gestores."}</p>
          )}
          <DialogFooter className="items-center gap-2 sm:justify-between">
            {can.remove ? (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className={confirmDelete ? "text-sm font-medium text-destructive hover:underline" : "text-sm text-muted-foreground hover:underline"}
              >
                {confirmDelete ? "Clique de novo para excluir" : "Excluir tarefa"}
              </button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
