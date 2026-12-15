"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button, cn, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@venore/plugin-sdk/ui";
import { DeletePlanButton } from "./delete-plan-button";

// Bloco "Planner" do chamado, no topo da coluna da conversa (o Colabora o põe lá). Um cartão: o cabeçalho recolhe e
// abre a lista (a escolha fica no navegador e vale para todos os chamados) e "Editar planner" abre o planner inteiro
// num diálogo (nova tarefa e "Por etapa"), sem sair do chamado. O conteúdo vem pronto do servidor; depois de cada ação
// o router.refresh() o redesenha com o diálogo aberto. O detalhe de uma tarefa abre por cima (diálogo dentro de
// diálogo, suportado pelo Radix).

const COLLAPSED_KEY = "venore.planner.ticket-collapsed";
const COLLAPSED_EVENT = "venore-planner-collapsed";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(COLLAPSED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COLLAPSED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function writeCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, value ? "1" : "0");
  } catch {
    // Sem armazenamento (aba privada): vale só até recarregar.
  }
  window.dispatchEvent(new Event(COLLAPSED_EVENT));
}

export function TicketPlanBlock({
  planId,
  title,
  summary,
  status,
  taskCount,
  fullHref,
  canDelete,
  buttonLabel,
  moreLabel,
  list,
  footer,
  children,
}: {
  planId: string;
  /** Nome do planner (título do diálogo). */
  title: string;
  /** Progresso e entrega final (subtítulo do diálogo). */
  summary: string;
  /** Resumo curto ao lado de "Planner" ("2 de 5 em aberto"). */
  status: string;
  taskCount: number;
  fullHref: string;
  /** Só o dono exclui o planner. */
  canDelete: boolean;
  buttonLabel: string;
  /** "Ver as N tarefas", quando a lista não mostra todas. */
  moreLabel: string | null;
  /** A lista curta (até 4 tarefas). */
  list: ReactNode;
  /** Rodapé fixo do card (tarefas do chamado em outros planners e os atalhos), mesmo com a lista recolhida. */
  footer?: ReactNode;
  /** O conteúdo do diálogo. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // No servidor e na hidratação, aberto; logo depois vale a escolha guardada.
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const bodyId = `planner-${planId}`;

  return (
    <section aria-label="Planner" className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => writeCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-sm text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", collapsed && "-rotate-90")} />
          <span className="text-sm font-semibold text-foreground">Planner</span>
          <span className="truncate text-xs text-muted-foreground">{status}</span>
        </button>
        <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setOpen(true)}>
          {buttonLabel}
        </Button>
      </div>
      {!collapsed && (
        <div id={bodyId} className="border-t">
          {list}
          {moreLabel && (
            <div className="border-t px-4 py-2.5">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {moreLabel}
              </button>
            </div>
          )}
        </div>
      )}
      {footer && <div className="border-t">{footer}</div>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-4 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{summary}</DialogDescription>
          </DialogHeader>
          <div className="-mx-6 min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-1">{children}</div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Link
              href={fullHref}
              className="rounded-sm text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Abrir a página do planner (quadro, cronograma e pessoas)
            </Link>
            {canDelete && <DeletePlanButton planId={planId} taskCount={taskCount} onDeleted={() => setOpen(false)} />}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
