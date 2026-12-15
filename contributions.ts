import type { PluginContributions } from "@venore/plugin-sdk";
import { plannerBreadcrumbSegments } from "./breadcrumbs";
import { sendDueReminders } from "./features/notices/service";

export const plannerContributions: PluginContributions = {
  breadcrumbSegments: plannerBreadcrumbSegments,
  // Lembretes de entrega ("vence amanhã", "venceu") na caixa de avisos do site. O cron do core chama de hora em hora.
  scheduledJobs: [{ key: "due-reminders", intervalMinutes: 60, run: sendDueReminders }],
  // Entrada permanente para a caixa de avisos do site (o alerta do cabeçalho só aparece com aviso novo).
  userNavItems: async () => [{ key: "planner.avisos", label: "Avisos", href: "/avisos" }],
};
