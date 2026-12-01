import type { PluginContributions } from "@venore/plugin-sdk";
import { plannerBreadcrumbSegments } from "./breadcrumbs";

export const plannerContributions: PluginContributions = {
  breadcrumbSegments: plannerBreadcrumbSegments,
};
