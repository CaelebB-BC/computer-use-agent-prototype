import { Action } from "./actionSchema";

/**
 * Represents a context entry for a single step in the automation process
 */
export interface ActionContext {
  step: number;
  reasoning: string;
  actions: Action[];
  screenshot: Buffer;
}

/**
 * Result type that includes both the generated actions and updated context
 */
export interface PlanActionsResult {
  actions: Action[];
  context: ActionContext[];
}

export function buildcontext(context: ActionContext[]): string {
  let contextContext = "";
  if (context.length > 0) {
    contextContext = "\n\nPREVIOUS STEPS TAKEN:\n";
    for (const entry of context) {
      const actionSummary = entry.actions
        .map((action) => {
          if (action.type === "click") {
            return `clicked at (${action.x}, ${action.y})`;
          } else if (action.type === "type") {
            return `typed "${action.text}"`;
          } else if (action.type === "keypress") {
            return `pressed ${action.key}`;
          } else if (action.type === "scroll") {
            return `scrolled ${action.deltaY}px`;
          } else if (action.type === "wait") {
            return `waited ${action.ms}ms`;
          } else if (action.type === "done") {
            return `completed with reasoning: ${action.reasoning}`;
          }
          return JSON.stringify(action);
        })
        .join(", ");
      contextContext += `Step ${entry.step}:\n`;
      contextContext += `  Reasoning: ${entry.reasoning}\n`;
      contextContext += `  Actions: ${actionSummary}\n`;
    }
    contextContext +=
      "\nUse this context to understand what has already been done and avoid repeating actions.\n";
  }
  return contextContext;
}
