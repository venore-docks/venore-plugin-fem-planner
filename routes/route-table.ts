import { asPluginPage, type PluginRouteTable } from "@venore/plugin-sdk";
import { StandaloneHomePage, StandalonePlanPage } from "./standalone/pages";

// Tela própria do Planner, dentro da casca do portal. Com o Colabora ativo, a equipe usa as mesmas telas pela aba
// Planner do Colabora (/colabora/planner…, rotas do Colabora que renderizam o barrel deste plugin).
export const plannerRouteTable: PluginRouteTable = {
  public: [
    { pattern: "planner", Component: asPluginPage(StandaloneHomePage) },
    { pattern: "planner/:planId", Component: asPluginPage(StandalonePlanPage) },
  ],
};
