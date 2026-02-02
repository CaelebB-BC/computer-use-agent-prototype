import { chromium } from "@playwright/test";
import { runAgentLoop } from "./agent/agentLoop";
import { config } from "./config";

async function main() {
  // Parse command-line arguments
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error("Usage: node src/main.ts <website-url> <goal>");
    console.error("\nExample:");
    console.error(
      '  node src/main.ts "https://www.google.com" "Search for AI"',
    );
    process.exit(1);
  }

  const website = args[0];
  const goal = args.slice(1).join(" ");

  // Validate URL
  try {
    new URL(website);
  } catch (error) {
    console.error(`Error: Invalid website URL: ${website}`);
    process.exit(1);
  }

  console.log("Computer Use Agent - Starting...\n");

  // Launch browser
  const browser = await chromium.launch({
    headless: config.headless,
    slowMo: config.slowMo,
  });

  try {
    // Create a new page
    const page = await browser.newPage({
      viewport: { width: config.viewportWidth, height: config.viewportHeight },
    });

    // Run the agent loop
    await runAgentLoop(
      page,
      website,
      goal,
      config.maxIterations,
      config.screenshotDelay,
      config.viewportWidth,
      config.viewportHeight,
    );

    console.log("\nAgent task completed!");
  } catch (error) {
    console.error("\nError during agent execution:", error);
    process.exit(1);
  } finally {
    await browser.close();
    console.log("Browser closed.");
  }
}

// Run the main function
main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
