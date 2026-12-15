import { isStoredRole, taskPermissions } from "./access";

// "Vincular tarefa" dentro de um chamado: quais tarefas de quem está vendo podem ser ligadas a ele. Puro.
//
// Entram só tarefas de planners AVULSOS de que a pessoa participa (dono, gestor ou membro, pela linha em plan_members):
// num planner de chamado o papel vem do Colabora a cada leitura e as tarefas já pertencem àquele chamado. Da tarefa:
// não concluída, sem chamado ligado (trocar o chamado de uma tarefa é no diálogo dela) e que a pessoa pode editar
// (a mesma regra que o servidor confere ao salvar). O chamado em si é conferido ao salvar, em nome de quem age.

export type LinkablePlanInput = { id: string; title: string; ticketId: number | null; role: string };
export type LinkableTaskInput = {
  id: string;
  planId: string;
  title: string;
  status: string;
  ticketId: number | null;
  assigneeEmail: string | null;
  createdByEmail: string | null;
  dueDate: string | null;
  position: number;
};

export type LinkableTask = { id: string; title: string; dueDate: string | null };
export type LinkableGroup = { planId: string; planTitle: string; tasks: LinkableTask[] };

/** Grupos por planner, na ordem dos planners recebida; dentro de cada um, a ordem do planner (posição). */
export function linkableTasks(viewerEmail: string, plans: LinkablePlanInput[], tasks: LinkableTaskInput[]): LinkableGroup[] {
  const groups: LinkableGroup[] = [];
  for (const plan of plans) {
    if (plan.ticketId !== null || !isStoredRole(plan.role)) continue;
    const role = plan.role;
    const own = tasks
      .filter((task) => task.planId === plan.id && task.status !== "done" && task.ticketId === null)
      .filter((task) => taskPermissions(role, { isAssignee: task.assigneeEmail === viewerEmail, isCreator: task.createdByEmail === viewerEmail }).edit)
      .sort((a, b) => a.position - b.position)
      .map((task) => ({ id: task.id, title: task.title, dueDate: task.dueDate }));
    if (own.length > 0) groups.push({ planId: plan.id, planTitle: plan.title, tasks: own });
  }
  return groups;
}
