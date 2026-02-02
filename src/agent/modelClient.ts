import { GoogleGenerativeAI } from "@google/generative-ai";
import { Action, BoundingBox } from "./actionSchema";
import { config } from "../config";
import { ActionContext, PlanActionsResult } from "./agentContext";
import { buildPrompt } from "./agentPrompt";

// Initialize the Gemini API client
let genAI: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!genAI) {
    if (!config.geminiApiKey) {
      throw new Error(
        "GEMINI_API_KEY is not set. Please set it in your environment variables.",
      );
    }
    genAI = new GoogleGenerativeAI(config.geminiApiKey);
  }
  return genAI;
}

/**
 * Response format from the model including reasoning
 */
interface ModelResponse {
  reasoning: string;
  actions: Action[];
}

/**
 * Extracts a balanced JSON object from text using brace counting
 * Returns the first complete JSON object found, or null if none found
 */
function extractBalancedJSON(text: string, startIndex: number = 0): string | null {
  const firstBrace = text.indexOf("{", startIndex);
  if (firstBrace === -1) return null;

  let braceCount = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = firstBrace; i < text.length; i++) {
    const char = text[i];

    if (escapeNext) {
      escapeNext = false;
      continue;
    }

    if (char === "\\") {
      escapeNext = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === "{") braceCount++;
      if (char === "}") {
        braceCount--;
        if (braceCount === 0) {
          return text.substring(firstBrace, i + 1);
        }
      }
    }
  }

  return null;
}

/**
 * Generates actions based on the goal and screenshot using Gemini Flash
 * Maintains context of previous actions and screenshots throughout the task
 */
export async function planActions(
  goal: string,
  screenshot: Buffer,
  step: number,
  viewportWidth: number,
  viewportHeight: number,
  context: ActionContext[] = [],
): Promise<PlanActionsResult> {
  const client = getClient();
  const model = client.getGenerativeModel({ model: config.geminiModel });

  // Convert screenshot buffer to base64
  const base64Screenshot = screenshot.toString("base64");

  // Build the prompt for Gemini
  const prompt = buildPrompt(goal, step, context);

  try {
    // Generate content with the image using JSON response mode
    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "image/png",
                data: base64Screenshot,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const response = result.response;
    const text = response.text().trim();

    console.log("Gemini response:", text);
    console.log("---");

    // Try to extract JSON from the response with multiple strategies
    let jsonText: string | null = null;
    let modelResponse: ModelResponse | null = null;

    // Strategy 1: Try to find complete JSON object with balanced braces (most reliable)
    jsonText = extractBalancedJSON(text);
    if (jsonText) {
      console.log("Extracted balanced JSON object from text");
    }

    // Strategy 2: Try to extract from markdown code blocks
    if (!jsonText && text.includes("```")) {
      const codeBlockMatch = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      if (codeBlockMatch) {
        jsonText = extractBalancedJSON(codeBlockMatch[1]);
        if (jsonText) {
          console.log("Extracted JSON from markdown code block");
        }
      }
    }

    // If we still couldn't find JSON, throw an error
    if (!jsonText) {
      console.error("Could not extract JSON from response");
      console.error("Full response:", text);
      throw new Error("No valid JSON object found in response");
    }

    // Parse the JSON response
    try {
      modelResponse = JSON.parse(jsonText) as ModelResponse;
      console.log("Successfully parsed JSON");
      console.log("Model reasoning:", modelResponse.reasoning);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      console.error("Attempted to parse:", jsonText);
      throw new Error(
        `Failed to parse JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}`,
      );
    }

    // Validate the response structure
    if (!modelResponse || typeof modelResponse !== "object") {
      throw new Error("Response is not a valid object");
    }

    if (
      !modelResponse.reasoning ||
      typeof modelResponse.reasoning !== "string"
    ) {
      throw new Error("Response missing valid 'reasoning' field");
    }

    if (!Array.isArray(modelResponse.actions)) {
      throw new Error("Response 'actions' field is not an array");
    }

    const actions = modelResponse.actions;

    // Validate each action
    for (const action of actions) {
      if (!action.type) {
        throw new Error(`Invalid action: missing type field`);
      }

      switch (action.type) {
        case "click":
          if (typeof action.x !== "number" || typeof action.y !== "number") {
            throw new Error(`Invalid click action: x and y must be numbers`);
          }
          break;
        case "type":
          if (typeof action.text !== "string") {
            throw new Error(`Invalid type action: text must be a string`);
          }
          break;
        case "keypress":
          if (typeof action.key !== "string") {
            throw new Error(`Invalid keypress action: key must be a string`);
          }
          break;
        case "scroll":
          if (typeof action.deltaY !== "number") {
            throw new Error(`Invalid scroll action: deltaY must be a number`);
          }
          break;
        case "wait":
          if (typeof action.ms !== "number") {
            throw new Error(`Invalid wait action: ms must be a number`);
          }
          break;
        case "done":
          if (typeof action.reasoning !== "string") {
            throw new Error(`Invalid done action: reasoning must be a string`);
          }
          if (typeof action.success !== "boolean") {
            throw new Error(`Invalid done action: success must be a boolean`);
          }
          break;
        default:
          throw new Error(`Unknown action type: ${(action as any).type}`);
      }
    }

    // Scale coordinates from 1000x1000 space to actual viewport dimensions
    const scaledActions = actions.map((action): Action => {
      if (action.type === "click") {
        let scaledX: number;
        let scaledY: number;

        // If bounding box is provided, use it to calculate the center
        if (action.boundingBox) {
          const box = action.boundingBox;
          // Scale bounding box coordinates to actual viewport dimensions
          const scaledYmin = Math.round((box.ymin / 1000) * viewportHeight);
          const scaledXmin = Math.round((box.xmin / 1000) * viewportWidth);
          const scaledYmax = Math.round((box.ymax / 1000) * viewportHeight);
          const scaledXmax = Math.round((box.xmax / 1000) * viewportWidth);

          // Calculate center of the bounding box
          scaledX = Math.round((scaledXmin + scaledXmax) / 2);
          scaledY = Math.round((scaledYmin + scaledYmax) / 2);

          console.log(
            `Bounding box: [${box.ymin}, ${box.xmin}, ${box.ymax}, ${box.xmax}] -> [${scaledYmin}, ${scaledXmin}, ${scaledYmax}, ${scaledXmax}]`,
          );
          console.log(
            `Clicking center of bounding box: (${scaledX}, ${scaledY})`,
          );

          // Return with scaled bounding box for reference
          return {
            type: "click",
            x: scaledX,
            y: scaledY,
            boundingBox: {
              ymin: scaledYmin,
              xmin: scaledXmin,
              ymax: scaledYmax,
              xmax: scaledXmax,
            },
          };
        } else {
          // Fallback: use provided coordinates directly
          scaledX = Math.round((action.x / 1000) * viewportWidth);
          scaledY = Math.round((action.y / 1000) * viewportHeight);
          console.log(
            `Scaling click: (${action.x}, ${action.y}) -> (${scaledX}, ${scaledY})`,
          );
          return { type: "click", x: scaledX, y: scaledY };
        }
      } else if (action.type === "scroll") {
        // Scale scroll delta proportionally
        const scaledDeltaY = Math.round(
          (action.deltaY / 1000) * viewportHeight,
        );
        console.log(`Scaling scroll: ${action.deltaY} -> ${scaledDeltaY}`);
        return { type: "scroll", deltaY: scaledDeltaY };
      }
      return action;
    });

    // Add current step to context
    const updatedcontext: ActionContext[] = [
      ...context,
      {
        step,
        reasoning: modelResponse.reasoning,
        actions: scaledActions,
        screenshot,
      },
    ];

    return {
      actions: scaledActions,
      context: updatedcontext,
    };
  } catch (error) {
    console.error("Error generating actions from Gemini:", error);

    if (error instanceof Error) {
      console.error("Error details:", error.message);
    }

    // Return empty actions but keep the context intact
    return {
      actions: [],
      context,
    };
  }
}
