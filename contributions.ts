import type { PluginContributions } from "@venore/plugin-sdk";
import { plannerBreadcrumbSegments } from "./breadcrumbs";

export const plannerContributions: PluginContributions = {
  breadcrumbSegments: plannerBreadcrumbSegments,
  // Lembretes de entrega ("vence amanhã", "venceu") na caixa de avisos do site. O cron do core chama de hora em hora.
  // Import tardio: as contributions são lidas por todo o core (inclusive fora do Next, em testes e scripts), e o service
  // é `server-only`.
  scheduledJobs: [{ key: "due-reminders", intervalMinutes: 60, run: async () => (await import("./features/notices/service")).sendDueReminders() }],
  // Entrada permanente para a caixa de avisos do site (o alerta do cabeçalho só aparece com aviso novo).
  userNavItems: async () => [{ key: "planner.avisos", label: "Avisos", href: "/avisos" }],
};
