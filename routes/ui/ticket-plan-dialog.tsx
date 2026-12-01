"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@venore/plugin-sdk/ui";

// Diálogo "Editar planner" da seção do chamado: o planner inteiro (nova tarefa e "Por etapa") sem sair do chamado. O
// conteúdo vem pronto do servidor (`children`); depois de cada ação o router.refresh() o redesenha com o diálogo
// aberto. O detalhe de uma tarefa abre por cima (diálogo dentro de diálogo, suportado pelo Radix). Dois gatilhos: o
// botão do cabeçalho e, quando a lista corta, "Ver as N tarefas" — por isso o estado fica aqui e não num DialogTrigger.
export function TicketPlanDialog({
  title,
  summary,
  fullHref,
  buttonLabel,
  moreLabel,
  header,
  list,
  children,
}: {
  title: string;
  summary: string;
  fullHref: string;
  buttonLabel: string;
  /** "Ver as N tarefas", quando a lista da seção não mostra todas. */
  moreLabel: string | null;
  /** Título da seção (à esquerda do botão). */
  header: ReactNode;
  /** A lista curta da seção. */
  list: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {header}
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          {buttonLabel}
        </Button>
      </div>
      {list}
      {moreLabel && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {moreLabel}
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-4 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{summary}</DialogDescription>
          </DialogHeader>
          <div className="-mx-6 min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-1">{children}</div>
          <Link
            href={fullHref}
            className="inline-flex self-start rounded-sm text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Abrir a página do planner (quadro, cronograma e pessoas)
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}
