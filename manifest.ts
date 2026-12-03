import type { PluginManifest } from "@venore/plugin-sdk";

// Faixa escrita à mão, não importada do CORE_VERSION corrente (mesmo motivo dos outros plugins: importar a versão
// corrente tornaria a checagem sempre trivial).
export const plannerManifest: PluginManifest = {
  manifestVersion: "1.0.0",
  key: "planner",
  name: "Planner",
  version: "0.3.0",
  description:
    "Planners com tarefas, responsáveis e prazos, por etapa, em quadro ou em cronograma. Funciona sozinho (/planner) e, com o Colabora ativo, ganha a aba Planner no Colabora e uma seção dentro de cada chamado.",
  compatibility: { coreVersion: ">=2.0.0 <3.0.0" },
  // Colabora é OPCIONAL: com ele, o plano pode nascer num chamado (quem acessa é a equipe do chamado) e os links
  // levam ao chamado. Sem ele, só planos avulsos. Consumido por importActivePluginBarrel (shared/colabora-bridge.ts).
  dependencies: [{ pluginKey: "colabora", type: "optional" }],
  // Banco próprio: schema Postgres `planner` (planos, pessoas e tarefas). O core aplica as migrations ao instalar.
  migrationsPath: "./migrations",
  // Sem item no menu principal de propósito: a entrada é pela aba Planner do Colabora (ou /planner direto).
};
