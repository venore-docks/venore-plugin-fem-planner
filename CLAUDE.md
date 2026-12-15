# @venore/plugin-fem-planner — instruções para o Claude

Plugin do Venore Docks, instalado no core como dependência git (`@venore/plugin-fem-planner`, repositório
`venore-docks/venore-plugin-fem-planner`). Este repo não roda sozinho: typecheck, lint, testes e build rodam **a partir do
core**. Visão geral: `README.md`.

## Regras de arquitetura

As do core: `AGENTS.md` (camadas handler → service → store, `OperationResult<T>`), `.claude/rules/plugin-routes.md`
(toda rota em `routes/route-table.ts`), `.claude/rules/css-tokens.md` (só tokens) e `.claude/rules/ui-design.md`
(cor só para o que pede ação, uma ação principal por bloco, um nível de caixa). As telas seguem o desenho do Colabora
(`venore-plugin-colabora`), que é a referência dessa regra: listas `divide-y`, abas sublinhadas, "Por etapa" igual à
Fila "Em aberto", ações sem confirmação com "Desfazer" no aviso, `<select>` nativo dentro de diálogo.

## Pontos que importam

- **Independente do Colabora.** O Colabora é dependência OPCIONAL nos dois sentidos, sempre por
  `importActivePluginBarrel` (nunca import direto):
  - o Planner chama `getPlannerTicketContext(ticketId)` do barrel do Colabora (`shared/colabora-bridge.ts`) para saber
    se quem está vendo é da equipe do chamado e quem pode receber tarefa;
  - o Colabora chama o barrel do Planner (`index.ts`) para a aba Planner e a seção do chamado. Mudar o que o barrel
    exporta = mudar o Colabora junto.
- **As molduras são de quem chama.** `PlannerHome`, `PlanBoard` e `TicketPlannerSection` só desenham o conteúdo; título,
  abas, "voltar" e "Novo planner" ficam na moldura (a do Colabora ou a de `routes/standalone/pages.tsx`). Os endereços
  vêm em `PlannerLinks` (textos, atravessam para o cliente).
- **Acesso por papel** (`shared/access.ts`, puro): dono, gestor, membro e convidado de tarefa (tabela no `README.md`).
  Sem papel responde "não encontrado". Toda leitura e mudança passa por `loadAccessiblePlan` (`shared/plan-access.ts`),
  que devolve o papel; cada service confere `planPermissions`/`taskPermissions` e a tela só esconde o que o servidor já
  recusa. Quem recebe tarefa NÃO vira participante (é convidado, calculado pelas tarefas). Num planner de chamado o
  papel vem do Colabora a cada leitura; a linha em `plan_members` só faz o planner aparecer na área do Planner.
- **`TicketPlannerSection` confia no `context`** que o Colabora passa (chamada servidor → servidor, depois da checagem
  dele). As ações vindas do navegador nunca confiam: revalidam pelo barrel do Colabora.
- **Pessoas = e-mail minúsculo** (`normalizeEmail`). A equipe do chamado vem do Zammad (via Colabora), casada pelo
  e-mail, como o Colabora faz com o portal.
- **Datas** são dias (AAAA-MM-DD) no fuso de São Paulo (`shared/dates.ts`). "Atrasada" = não concluída e entrega antes
  de hoje.
- **Banco**: schema `planner` (`database/schema/index.ts`); acesso só por `shared/plan-store.ts`. Migration nova: mudar o
  schema e rodar `powershell -NoProfile -File scripts\db-generate.ps1 -Name <nome>` (nunca editar `_journal.json`). Toda migration nova ganha o SQL de reversão em `migrations/down/` (aplicado à mão; o drizzle não tem volta).
  Scripts `.ps1` só em ASCII.

## Verificar

Testes unitários (puros) com o core em `../venore-docks`, sempre pelo PowerShell (no Git Bash o vitest do core falha):

```powershell
$env:CORE_DIR = "C:\dev\venore\venore-docks"; Set-Location C:\dev\venore\venore-docks
npx vitest run --config C:\dev\venore\venore-plugin-fem-planner\tests\vitest.unit.config.ts --reporter=dot
```

(O `node_modules` do plugin precisa ser um junction para o do core enquanto roda.) Typecheck e lint: com o plugin
apontado no core (`node_modules/@venore/plugin-fem-planner` → este repo, `npm run gen:registries`) e o `tsc`/`eslint` do core.

## Versão

`package.json#version` = `manifest.ts#version` = tag `vX.Y.Z`. O workflow `tag-release` cria a tag quando a versão nova
chega no `main`. O core passa a usar a versão nova com a skill `bump-plugin` do core. O repo precisa ser **público**.
