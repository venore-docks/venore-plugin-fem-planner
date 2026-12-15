import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { MyTask, Person, PlanSummary, PlannerHomeData } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { listOpenTasksOf, listPlansOf, listTasksOfPlans } from "../../shared/plan-store";
import { finalDue, progress, sortTasks } from "../../shared/tasks";
import { taskPermissions } from "../../shared/access";
import { ticketOf, toTaskView } from "../../shared/view";

// Nas listas da área do Planner as linhas levam ao planner (sem diálogo): só a etapa da própria tarefa muda dali, o que
// qualquer papel pode. O resumo de um planner não tem ação por tarefa.
const OWN_TASK = taskPermissions("guest", { isAssignee: true, isCreator: false });
const READ_ONLY = { view: true, edit: false, describe: false, advance: false, remove: false };

// Área do Planner: as tarefas em aberto da pessoa (de qualquer plano) e os planos de que ela participa.
export async function getPlannerHome(viewer: Person): Promise<OperationResult<PlannerHomeData>> {
  const today = todayIso();
  const [plans, mine] = await Promise.all([listPlansOf(viewer.email), listOpenTasksOf(viewer.email)]);
  const rows = await listTasksOfPlans(plans.map((plan) => plan.id));

  const summaries: PlanSummary[] = plans.map((plan) => {
    const planTasks = rows.filter((row) => row.planId === plan.id).map((row) => toTaskView(row, today, READ_ONLY));
    const { done, total } = progress(planTasks);
    return { id: plan.id, title: plan.title, ticket: ticketOf(plan), done, total, dueDate: finalDue(planTasks), late: planTasks.filter((task) => task.late).length };
  });

  // Atrasadas primeiro, depois a entrega mais próxima (sortTasks já põe a data mais antiga no topo).
  const myTasks: MyTask[] = sortTasks(
    mine.map(({ task, plan }) => ({ ...toTaskView(task, today, OWN_TASK), planTitle: plan.title, ticket: ticketOf(plan) })),
  );

  return { success: true, data: { me: viewer, myTasks, plans: summaries } };
}
