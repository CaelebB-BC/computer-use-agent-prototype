import { Page } from "@playwright/test";
import { Action } from "./actionSchema";

/**
 * Executes a single action using Playwright
 */
export async function executeAction(page: Page, action: Action): Promise<void> {
  switch (action.type) {
    case "click":
      await page.mouse.click(action.x, action.y);
      break;

    case "type":
      await page.keyboard.type(action.text);
      break;

    case "keypress":
      await page.keyboard.press(action.key);
      break;

    case "scroll":
      await page.mouse.wheel(0, action.deltaY);
      break;

    case "wait":
      await page.waitForTimeout(action.ms);
      break;

    case "done":
      console.log(
        `Task ${action.success ? "completed" : "cannot be completed"}: ${action.reasoning}`,
      );
      break;

    default:
      const _exhaustive: never = action;
      throw new Error(`Unknown action type: ${JSON.stringify(_exhaustive)}`);
  }
}

/**
 * Executes multiple actions sequentially
 */
export async function executeActions(
  page: Page,
  actions: Action[],
): Promise<void> {
  for (const action of actions) {
    await executeAction(page, action);
  }
}
