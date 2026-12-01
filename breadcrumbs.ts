import type { BreadcrumbSegmentDefinition } from "@venore/plugin-sdk";
import { dynamicBreadcrumbSegment, staticBreadcrumbSegment } from "@venore/plugin-sdk";

// Trilha da tela própria (/planner). As telas dentro do Colabora (/colabora/planner) têm a trilha do Colabora.
export const plannerBreadcrumbSegments: BreadcrumbSegmentDefinition[] = [
  staticBreadcrumbSegment({ key: "planner.public", segments: ["planner"], label: "Planner" }),
  dynamicBreadcrumbSegment({
    key: "planner.public.plan",
    segments: ["planner", ":planId"],
    paramName: "planId",
    // Nome do planner (só para quem pode vê-lo). Import preguiçoso: este arquivo entra nos registros do core.
    resolveLabel: async (planId) => {
      const { getPlanHandler } = await import("./features/get-plan/handler");
      const result = await getPlanHandler(planId);
      return result.success ? result.data.title : null;
    },
  }),
];
