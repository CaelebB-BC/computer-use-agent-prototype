import { Page } from "@playwright/test";
import { executeActions } from "./actionExecutor";
import { Action } from "./actionSchema";
import * as modelClient from "./modelClient";
import { ActionContext } from "./agentContext";
import * as fs from "fs";
import * as path from "path";

/**
 * Main agent loop that captures screenshots, plans actions, and executes them
 */
export async function runAgentLoop(
  page: Page,
  website: string,
  goal: string,
  maxIterations: number,
  screenshotDelay: number,
  viewportWidth: number,
  viewportHeight: number,
): Promise<void> {
  console.log(`Starting agent loop...`);
  console.log(`Website: ${website}`);
  console.log(`Goal: ${goal}`);
  console.log(`Max iterations: ${maxIterations}\n`);

  // Setup screenshots directory - clear existing screenshots or create new directory
  const screenshotsDir = path.join(process.cwd(), "screenshots");
  if (fs.existsSync(screenshotsDir)) {
    // Directory exists, clear all files in it
    const files = fs.readdirSync(screenshotsDir);
    for (const file of files) {
      const filePath = path.join(screenshotsDir, file);
      if (fs.statSync(filePath).isFile()) {
        fs.unlinkSync(filePath);
      }
    }
    console.log(`Cleared ${files.length} file(s) from screenshots directory`);
  } else {
    // Directory doesn't exist, create it
    fs.mkdirSync(screenshotsDir, { recursive: true });
    console.log(`Created screenshots directory: ${screenshotsDir}`);
  }

  // Navigate to the website
  console.log(`Navigating to ${website}...`);
  await page.goto(website, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });

  // Wait a bit for dynamic content to render
  console.log("Page loaded, waiting for content to render...");
  await page.waitForTimeout(2000);
  console.log("Page ready\n");

  let iteration = 0;
  let done = false;
  let context: ActionContext[] = [];

  while (!done && iteration < maxIterations) {
    iteration++;
    console.log(`--- Iteration ${iteration} ---`);

    await page.waitForTimeout(screenshotDelay);

    // Capture screenshot with datetime filename
    console.log("Capturing screenshot...");
    const now = new Date();
    const timestamp = now.toISOString().replace(/:/g, "-").replace(/\..+/, "");
    const screenshotFilename = `screenshot_${timestamp}_iteration_${iteration}.png`;
    const screenshotPath = path.join(screenshotsDir, screenshotFilename);

    const screenshot = await page.screenshot({
      fullPage: false,
      path: screenshotPath,
    });

    console.log(`Screenshot saved to: ${screenshotPath}`);

    // Get actions from model
    console.log("Planning actions based on goal and screenshot...");
    const result = await modelClient.planActions(
      goal,
      screenshot,
      iteration,
      viewportWidth,
      viewportHeight,
      context,
    );

    const actions = result.actions;
    context = result.context;

    console.log(`Received ${actions.length} actions:`, actions);

    // Check if there's a done action
    const doneAction = actions.find((action) => action.type === "done");
    if (doneAction && doneAction.type === "done") {
      console.log("\n" + "=".repeat(60));
      if (doneAction.success) {
        console.log("✓ TASK COMPLETED SUCCESSFULLY");
      } else {
        console.log("✗ TASK CANNOT BE COMPLETED");
      }
      console.log("=".repeat(60));
      console.log("\nReasoning:");
      console.log(doneAction.reasoning);
      console.log("\n" + "=".repeat(60) + "\n");
      done = true;
      break;
    }

    // Execute actions
    console.log("Executing actions...");
    await executeActions(page, actions);
    console.log("Actions executed successfully\n");
  }

  console.log(`\nAgent loop completed after ${iteration} iteration(s)`);
}
