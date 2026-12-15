// Barrel público do Planner. Outro plugin (hoje o Colabora, dependência opcional dele) consome SÓ daqui, por
// importActivePluginBarrel("planner"): sem o Planner instalado/ativo, recebe null e esconde a aba e a seção.
//
// O Colabora usa:
//   PlannerHome + parsePlannerFilter + NewPlanButton   aba Planner (/colabora/planner, /ext/colabora/app/planner)
//   getPlannerPlan + PlanBoard + parsePlanView          um planner (/colabora/planner/:planId), com a moldura dele
//   TicketPlannerSection                                seção "Planner" no chamado (equipe)
//   countOpenTicketTasks                                aviso "N tarefas abertas" ao concluir o chamado
//   getRequesterPlan + RequesterPlanView                "Plano de atendimento" do solicitante (só leitura)
//   onTicketStateChange                                 chamado pausado/finalizado → aviso a quem tem tarefa aberta dele
//   TicketPlannedIn                                     "Planejado em: <planner>" e "Vincular tarefa" no chamado (outros planners)
// Os endereços vêm sempre de quem chama (PlannerLinks), para cada moldura manter os seus.

export { getPlanHandler as getPlannerPlan, countOpenTicketTasksHandler as countOpenTicketTasks } from "./features/get-plan/handler";
export { getPlannerHomeHandler as getPlannerHome } from "./features/get-planner-home/handler";
export { PlannerHome, parsePlannerFilter } from "./routes/views/planner-home";
export type { PlannerFilter } from "./routes/views/planner-home";
export { PlanBoard, parsePlanView } from "./routes/views/plan-board";
export type { PlanView } from "./routes/views/plan-board";
export { TicketPlannerSection } from "./routes/views/ticket-section";
export { TicketPlannedIn } from "./routes/views/planned-in";
export { onTicketStateChangeHandler as onTicketStateChange } from "./features/notices/handler";
export { getRequesterPlanHandler as getRequesterPlan } from "./features/requester-view/handler";
export { RequesterPlanView } from "./routes/views/requester-plan";
export type { RequesterPlan } from "./shared/requester-plan";
export { NewPlanButton } from "./routes/ui/new-plan-button";
export { plannerBreadcrumbSegments } from "./breadcrumbs";

export type {
  MyTask,
  Person,
  PlanDetail,
  PlanSummary,
  PlanTicket,
  PlannerHomeData,
  PlannerLinks,
  TaskStatus,
  TaskView,
  TicketContext,
  TicketInfo,
} from "./contracts/types";
