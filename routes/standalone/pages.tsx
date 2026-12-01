import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isPluginActive } from "@venore/plugin-sdk";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import type { PlannerLinks } from "../../contracts/types";
import { getPlanHandler } from "../../features/get-plan/handler";
import { colaboraTicketBase } from "../../shared/colabora-bridge";
import { STANDALONE_BASE, ticketHref } from "../../shared/links";
import { NewPlanButton } from "../ui/new-plan-button";
import { PlanBoard, parsePlanView } from "../views/plan-board";
import { PlannerHome, parsePlannerFilter } from "../views/planner-home";

// Tela própria do Planner (/planner), dentro da casca do portal. É a entrada quando o Colabora não está instalado (com
// ele, a equipe entra pela aba Planner do Colabora, que mostra estas mesmas telas na moldura dele). Sem item no menu
// principal de propósito.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function enter(returnPath: string): Promise<PlannerLinks> {
  if (!(await isPluginActive("planner"))) notFound();
  const user = await getCurrentUser();
  if (!user.success || !user.data) redirect(`/login?callbackUrl=${encodeURIComponent(returnPath)}`);
  return { home: STANDALONE_BASE, planBase: STANDALONE_BASE, ticketBase: await colaboraTicketBase() };
}

function Frame({ title, subtitle, back, actions, children }: { title: string; subtitle?: string; back?: { href: string; label: string }; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-5xl space-y-6 pt-2 pb-8">
      <header className="space-y-5">
        {back && (
          <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4 rtl:rotate-180" />
            {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight break-words text-foreground">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
      </header>
      {children}
    </div>
  );
}

export async function StandaloneHomePage({ searchParams }: { searchParams: SearchParams }) {
  const links = await enter(STANDALONE_BASE);
  const query = await searchParams;
  return (
    <Frame title="Planner" subtitle="Planejamentos da equipe, dentro e fora de chamados." actions={<NewPlanButton planBase={links.planBase} />}>
      <PlannerHome links={links} filter={parsePlannerFilter(first(query.filtro))} />
    </Frame>
  );
}

export async function StandalonePlanPage({ params, searchParams }: { params: Promise<{ planId: string }>; searchParams: SearchParams }) {
  const { planId } = await params;
  const links = await enter(`${STANDALONE_BASE}/${planId}`);
  const query = await searchParams;
  const result = await getPlanHandler(planId);
  if (!result.success) {
    return (
      <Frame title="Planner" back={{ href: links.home, label: "Voltar ao Planner" }}>
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{result.error.message}</p>
      </Frame>
    );
  }
  const plan = result.data;
  const ticketLink = plan.ticket ? ticketHref(links, plan.ticket.id) : null;
  return (
    <Frame
      title={plan.title}
      subtitle={plan.ticket ? `Ligado ao chamado #${plan.ticket.number}${plan.ticket.group ? ` · ${plan.ticket.group}` : ""}` : `Criado por ${plan.createdBy.name}`}
      back={{ href: links.home, label: "Voltar ao Planner" }}
      actions={
        ticketLink ? (
          <Link href={ticketLink} className="inline-flex h-8 items-center rounded-md border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted">
            Abrir chamado
          </Link>
        ) : undefined
      }
    >
      <PlanBoard plan={plan} links={links} view={parsePlanView(first(query.visao))} />
    </Frame>
  );
}
