// Quem vê e mexe num planner. Puro.
//
//   owner    dono: quem criou (ou recebeu a posse). Tudo, inclusive excluir o planner, passar a posse e os papéis.
//   manager  gestor: cria e edita qualquer tarefa, convida e tira pessoas. Não exclui o planner.
//   member   membro: vê tudo, cria tarefas, edita as dele (as que criou ou que estão com ele) e muda a etapa de qualquer uma.
//   guest    convidado de tarefa: recebeu tarefa sem participar. Vê só as tarefas dele; muda a etapa e a descrição delas.
//   none     não vê (a tela responde como se o planner não existisse).
//
// Planner avulso: o papel é o guardado em plan_members; sem linha, quem tem tarefa é convidado.
// Planner de chamado: o Colabora manda. Quem o Colabora diz que é da equipe do chamado (responsável ou gestor do setor)
// é gestor (dono, se foi quem criou); qualquer outra pessoa é no máximo convidada de tarefa, MESMO com linha em
// plan_members (a linha só faz o planner aparecer na área do Planner). Assim, realocar o chamado muda os gestores.

export type StoredRole = "owner" | "manager" | "member";
export type PlanRole = StoredRole | "guest" | "none";

export function isStoredRole(value: unknown): value is StoredRole {
  return value === "owner" || value === "manager" || value === "member";
}

export const ROLE_LABEL: Record<Exclude<PlanRole, "none">, string> = { owner: "Dono", manager: "Gestor", member: "Membro", guest: "Convidado de tarefa" };

export function planRole(input: { storedRole: StoredRole | null; hasTicket: boolean; ticketStaff: boolean; hasAssignedTask: boolean }): PlanRole {
  if (input.hasTicket) {
    if (input.ticketStaff) return input.storedRole === "owner" ? "owner" : "manager";
    return input.hasAssignedTask ? "guest" : "none";
  }
  return input.storedRole ?? (input.hasAssignedTask ? "guest" : "none");
}

/** Vê o planner inteiro (todas as tarefas e as pessoas). O convidado vê só as tarefas dele. */
export function seesWholePlan(role: PlanRole): boolean {
  return role === "owner" || role === "manager" || role === "member";
}

export type PlanPermissions = {
  /** Criar tarefa. */
  addTask: boolean;
  /** Convidar e tirar pessoas (só planner avulso: no de chamado as pessoas vêm do chamado). */
  managePeople: boolean;
  /** Mudar papéis e passar a posse. */
  manageRoles: boolean;
  deletePlan: boolean;
  /** Escolher o que o solicitante do chamado vê (só planner de chamado; dono e gestores). */
  requesterView: boolean;
};

export function planPermissions(role: PlanRole, hasTicket: boolean): PlanPermissions {
  return {
    addTask: seesWholePlan(role),
    managePeople: !hasTicket && (role === "owner" || role === "manager"),
    manageRoles: !hasTicket && role === "owner",
    deletePlan: role === "owner",
    requesterView: hasTicket && (role === "owner" || role === "manager"),
  };
}

export type TaskPermissions = {
  /** Vê a tarefa. */
  view: boolean;
  /** Muda nome, responsável, datas e o vínculo com chamado. */
  edit: boolean;
  /** Muda a descrição. */
  describe: boolean;
  /** Muda a etapa. */
  advance: boolean;
  remove: boolean;
};

const NO_TASK: TaskPermissions = { view: false, edit: false, describe: false, advance: false, remove: false };

/** O que a pessoa pode numa tarefa. `mine` = está com ela ou foi ela quem criou. */
export function taskPermissions(role: PlanRole, task: { isAssignee: boolean; isCreator: boolean }): TaskPermissions {
  if (role === "owner" || role === "manager") return { view: true, edit: true, describe: true, advance: true, remove: true };
  if (role === "member") {
    const mine = task.isAssignee || task.isCreator;
    return { view: true, edit: mine, describe: mine, advance: true, remove: mine };
  }
  if (role === "guest" && task.isAssignee) return { view: true, edit: false, describe: true, advance: true, remove: false };
  return NO_TASK;
}

/** Quem pode tirar uma pessoa: dono tira qualquer um (menos o dono); gestor tira membros. */
export function canRemoveMember(actor: PlanRole, target: StoredRole): boolean {
  if (target === "owner") return false;
  if (actor === "owner") return true;
  return actor === "manager" && target === "member";
}
