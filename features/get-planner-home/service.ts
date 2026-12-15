import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { MyTask, Person, PlanSummary, PlannerHomeData } from "../../contracts/types";
import { taskPermissions } from "../../shared/access";
import { ticketInfosFor } from "../../shared/colabora-bridge";
import { todayIso } from "../../shared/dates";
import { listOpenTasksOf, listPlansOf, listTasksOfPlans } from "../../shared/plan-store";
import { finalDue, progress, sortTasks } from "../../shared/tasks";
import { planHeader, taskTicketOf, toTaskView } from "../../shared/view";

// Nas listas da área do Planner as linhas levam ao planner (sem diálogo): só a etapa da própria tarefa muda dali, o que
// qualquer papel pode. O resumo de um planner não tem ação por tarefa.
const OWN_TASK = taskPermissions("guest", { isAssignee: true, isCreator: false });
const READ_ONLY = { view: true, edit: false, describe: false, advance: false, remove: false };

// Área do Planner: as tarefas em aberto da pessoa (de qualquer plano) e os planos de que ela participa. Os chamados
// (dos planos e das tarefas) são lidos de uma vez no Colabora, em nome da pessoa. Um planner de chamado que ela não
// pode mais abrir (chamado realocado, por exemplo) sai da lista; as tarefas dela nele continuam em "Minhas tarefas",
// com o chamado como "restrito".
export async function getPlannerHome(viewer: Person): Promise<OperationResult<PlannerHomeData>> {
  const today = todayIso();
  const [plans, mine] = await Promise.all([listPlansOf(viewer.email), listOpenTasksOf(viewer.email)]);
  const [rows, infos] = await Promise.all([
    listTasksOfPlans(plans.map((plan) => plan.id)),
    ticketInfosFor([...plans.map((plan) => plan.ticketId), ...mine.flatMap(({ task, plan }) => [task.ticketId, plan.ticketId])]),
  ]);

  const summaries: PlanSummary[] = plans.flatMap((plan) => {
    const header = planHeader(plan, infos);
    if (header.ticketRestricted) return [];
    const planTasks = rows.filter((row) => row.planId === plan.id).map((row) => toTaskView(row, today, READ_ONLY, null));
    const { done, total } = progress(planTasks);
    return [{ id: plan.id, title: header.title, ticket: header.ticket, ticketInfo: header.ticketInfo, done, total, dueDate: finalDue(planTasks), late: planTasks.filter((task) => task.late).length }];
  });

  // Atrasadas primeiro, depois a entrega mais próxima (sortTasks já põe a data mais antiga no topo).
  const myTasks: MyTask[] = sortTasks(
    mine.map(({ task, plan }) => ({ ...toTaskView(task, today, OWN_TASK, taskTicketOf(task, plan.ticketId, infos)), planTitle: planHeader(plan, infos).title })),
  );

  return { success: true, data: { me: viewer, myTasks, plans: summaries } };
}
