"use client";

import { Button } from "@venore/plugin-sdk/ui";
import type { TaskStatus } from "../../contracts/types";
import { advanceLabel, nextStatus } from "../../shared/tasks";
import { changeTaskAction } from "../actions";
import { useTaskChange } from "./use-undo-toast";

// A ação única da linha: "Iniciar" (A fazer) ou "Concluir" (Em andamento). Concluída não tem botão.
export function AdvanceButton({ taskId, status }: { taskId: string; status: TaskStatus }) {
  const { busy, run } = useTaskChange();
  const next = nextStatus(status);
  const label = advanceLabel(status);
  if (!next || !label) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => run(() => changeTaskAction({ taskId, changes: { status: next } }), next === "doing" ? "Tarefa iniciada." : "Tarefa concluída.")}
    >
      {busy ? "Salvando…" : label}
    </Button>
  );
}
