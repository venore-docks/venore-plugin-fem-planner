// Vínculos manuais tarefa -> chamado (número no começo do nome e/ou "Chamado: /colabora/chamado/NNNNN" na descrição).
//
// DETECTAR (só leitura; não grava nada em banco nenhum):
//   cd C:\dev\venore\venore-docks
//   npx tsx --env-file=.env C:\dev\venore\venore-plugin-fem-planner\scripts\detect-ticket-links.ts --out C:\caminho\proposta.json
//   (--plan "Nome do planner" troca o planner; o padrão é "Colabora - Correções e melhorias")
//
// APLICAR (só depois da aprovação do Adoniran, com o arquivo revisado; exige a migration 0002 aplicada):
//   npx tsx --env-file=.env ...\detect-ticket-links.ts --apply C:\caminho\proposta.json --confirm
//   Grava só `ticket_id` das tarefas listadas em "links" que ainda estão sem chamado, numa transação, e escreve ao lado
//   o SQL de reversão (<arquivo>.undo.sql). Não mexe em chamado nenhum, nem no nome ou na descrição das tarefas.
//
// O número do chamado vira id pela tabela do Colabora (colabora.ticket_numbers) e, se faltar, pela API do Zammad
// (ZAMMAD_URL + ZAMMAD_API_TOKEN, só leitura). As regras de detecção são as de shared/link-detection.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { detectLink, numbersIn, type Detection } from "../shared/link-detection";

type Client = { query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>; connect: () => Promise<void>; end: () => Promise<void> };
type TaskRow = { id: string; title: string; description: string | null; ticketId: number | null };
type Proposal = { plan: { id: string; title: string }; generatedAt: string; links: { taskId: string; title: string; ticketId: number; number: string | null; sources: string[] }[]; review: { taskId: string; title: string; problem: string }[] };

const DEFAULT_PLAN = "Colabora - Correções e melhorias";

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith("--") ? process.argv[index + 1] : null;
}

async function connect(): Promise<Client> {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ausente. Rode a partir do core com --env-file=.env.");
  // O `pg` é o do core (o plugin não tem node_modules próprio): resolve a partir da pasta de onde o script foi chamado.
  const { Client: PgClient } = createRequire(path.join(process.cwd(), "package.json"))("pg") as { Client: new (config: { connectionString: string }) => Client };
  const client = new PgClient({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
}

async function hasColumn(client: Client, schema: string, table: string, column: string): Promise<boolean> {
  const result = await client.query("select 1 from information_schema.columns where table_schema = $1 and table_name = $2 and column_name = $3", [schema, table, column]);
  return result.rows.length > 0;
}

async function idsFromColabora(client: Client, numbers: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (numbers.length === 0) return map;
  try {
    const result = await client.query("select number, ticket_id from colabora.ticket_numbers where number = any($1)", [numbers]);
    for (const row of result.rows) map.set(String(row.number), Number(row.ticket_id));
  } catch {
    // Sem a tabela do Colabora: fica tudo para o Zammad.
  }
  return map;
}

async function idFromZammad(number: string): Promise<number | null> {
  const base = process.env.ZAMMAD_URL?.trim().replace(/\/+$/, "");
  const token = process.env.ZAMMAD_API_TOKEN?.trim();
  if (!base || !token) return null;
  try {
    const response = await fetch(`${base}/api/v1/tickets/search?query=${encodeURIComponent(`number:${number}`)}&limit=5`, { headers: { Authorization: `Token token=${token}` } });
    if (!response.ok) return null;
    const body = (await response.json()) as { assets?: { Ticket?: Record<string, { id: number; number: string }> } } | { id: number; number: string }[];
    const tickets = Array.isArray(body) ? body : Object.values(body.assets?.Ticket ?? {});
    return tickets.find((ticket) => String(ticket.number) === number)?.id ?? null;
  } catch {
    return null;
  }
}

function describe(detection: Detection): string {
  switch (detection.outcome) {
    case "link":
      return `LIGAR ao chamado ${detection.number ? `#${detection.number} ` : ""}(id ${detection.ticketId}) · pelo(a) ${detection.sources.join(" e ")}`;
    case "conflict":
      return `CONFLITO: nome e descrição apontam para chamados diferentes (ids ${detection.ticketIds.join(", ")})`;
    case "unresolved":
      return `NÃO ACHEI o chamado ${detection.refs.join(", ")}`;
    case "already":
      return `já ligada (id ${detection.ticketId})`;
    default:
      return "sem referência a chamado";
  }
}

async function detect(client: Client): Promise<void> {
  const planTitle = arg("plan") ?? DEFAULT_PLAN;
  const plans = await client.query("select id, title from planner.plans where title = $1", [planTitle]);
  if (plans.rows.length !== 1) throw new Error(plans.rows.length === 0 ? `Não achei o planner "${planTitle}".` : `Há ${plans.rows.length} planners chamados "${planTitle}". Informe outro critério.`);
  const plan = { id: String(plans.rows[0].id), title: String(plans.rows[0].title) };

  // Antes da migration 0002 a coluna ticket_id não existe: todas as tarefas contam como "sem chamado".
  const linkable = await hasColumn(client, "planner", "tasks", "ticket_id");
  const result = await client.query(`select id, title, description, ${linkable ? "ticket_id" : "null::integer as ticket_id"} from planner.tasks where plan_id = $1 order by position`, [plan.id]);
  const tasks: TaskRow[] = result.rows.map((row) => ({ id: String(row.id), title: String(row.title), description: row.description === null ? null : String(row.description), ticketId: row.ticket_id === null ? null : Number(row.ticket_id) }));

  const numbers = numbersIn(tasks);
  const ids = await idsFromColabora(client, numbers);
  for (const number of numbers) {
    if (ids.has(number)) continue;
    const id = await idFromZammad(number);
    if (id !== null) ids.set(number, id);
  }

  const proposal: Proposal = { plan, generatedAt: new Date().toISOString(), links: [], review: [] };
  console.log(`\nPlanner: ${plan.title} (${tasks.length} tarefas)${linkable ? "" : "\nAVISO: a migration 0002 ainda não foi aplicada neste banco (não há coluna ticket_id). A proposta vale; aplicar, só depois dela."}\n`);
  for (const task of tasks) {
    const detection = detectLink(task, (number) => ids.get(number) ?? null);
    if (detection.outcome === "none") continue;
    console.log(`- ${task.title}\n    ${describe(detection)}`);
    if (detection.outcome === "link") proposal.links.push({ taskId: task.id, title: task.title, ticketId: detection.ticketId, number: detection.number, sources: detection.sources });
    if (detection.outcome === "conflict" || detection.outcome === "unresolved") proposal.review.push({ taskId: task.id, title: task.title, problem: describe(detection) });
  }
  console.log(`\nResumo: ${proposal.links.length} para ligar · ${proposal.review.length} para conferir à mão · ${tasks.length - proposal.links.length - proposal.review.length} sem nada a fazer.`);
  console.log("Nada foi gravado.");
  const out = arg("out");
  if (out) {
    writeFileSync(out, `${JSON.stringify(proposal, null, 2)}\n`, "utf8");
    console.log(`Proposta salva em ${out}. Revise (apague de "links" o que não deve ser ligado) antes de aplicar.`);
  }
}

async function apply(client: Client, file: string): Promise<void> {
  if (!process.argv.includes("--confirm")) throw new Error("Aplicar grava no banco. Repita com --confirm depois da aprovação.");
  const proposal = JSON.parse(readFileSync(file, "utf8")) as Proposal;
  if (!(await hasColumn(client, "planner", "tasks", "ticket_id"))) throw new Error("A migration 0002 ainda não foi aplicada neste banco (não há coluna ticket_id).");
  const undo: string[] = [];
  await client.query("begin");
  try {
    for (const link of proposal.links) {
      if (!Number.isInteger(link.ticketId) || link.ticketId <= 0) throw new Error(`Chamado inválido na tarefa ${link.taskId}.`);
      // Só tarefa do planner da proposta e ainda sem chamado: rodar duas vezes não muda nada.
      const result = await client.query("update planner.tasks set ticket_id = $1, updated_at = now() where id = $2 and plan_id = $3 and ticket_id is null", [link.ticketId, link.taskId, proposal.plan.id]);
      if (result.rowCount === 1) {
        undo.push(`UPDATE "planner"."tasks" SET "ticket_id" = NULL WHERE "id" = '${link.taskId.replace(/'/g, "''")}' AND "ticket_id" = ${link.ticketId};`);
        console.log(`ligada: ${link.title} -> id ${link.ticketId}`);
      } else {
        console.log(`pulada (já ligada ou não está mais no planner): ${link.title}`);
      }
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
  const undoFile = `${file}.undo.sql`;
  writeFileSync(undoFile, `-- Desfaz os vinculos aplicados por detect-ticket-links.ts em ${new Date().toISOString()}.\nBEGIN;\n${undo.join("\n")}\nCOMMIT;\n`, "utf8");
  console.log(`\n${undo.length} tarefas ligadas. Reversão em ${undoFile}.`);
}

async function main(): Promise<void> {
  const client = await connect();
  try {
    const file = arg("apply");
    if (file) await apply(client, file);
    else await detect(client);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`ERRO: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
