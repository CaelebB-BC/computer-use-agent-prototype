# Computer Vision Use Agent Prototype

- Uses Gemini 2.0's multimodal capabilities to understand web pages
- Precisely identifies and clicks UI elements using object detection
- Maintains full task history including reasoning and actions across iterations
- Saves screenshots of each step for debugging and analysis
- Watch the agent work in real-time or headless

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd computer-use-agent-prototype
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Install Playwright Browsers

```bash
npm run install:browsers
```

This installs the Chromium browser binary required for Playwright.

### 4. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` and add your Gemini API key:

```env
GEMINI_API_KEY=your-actual-api-key-here
```

## Usage

### Basic Command

```bash
npm start "<website-url>" "<goal-description>"
```

### Examples

#### Search on Google
```bash
npm start "https://www.google.com" "Search for AI and open the first result"
```

#### Amazon Product Search
```bash
npm start "https://www.amazon.com/" "Find a 3 pack of cheap esp32 dev boards"
```

### Command-Line Arguments

- `<website-url>`: The starting URL (must be a valid URL with protocol)
- `<goal-description>`: Natural language description of what you want to accomplish

## Configuration

Edit `src/config.ts` to customize behavior:

```typescript
const config = {
  viewportWidth: 1280,        // Browser width in pixels
  viewportHeight: 720,        // Browser height in pixels
  headless: false,            // Set to true to hide browser window
  maxIterations: 100,         // Maximum steps before stopping
  screenshotDelay: 1000,      // Delay between actions (ms)
  slowMo: 1000,              // Slow down actions for visibility (ms)
  geminiApiKey: "...",       // From .env file
  geminiModel: "gemini-2.0-flash"  // Model to use
};
```

### Action Types

The agent can perform these actions:

- **click**: Click on UI elements (with bounding box detection)
- **type**: Type text into input fields
- **keypress**: Press special keys (Enter, Tab, Escape, etc.)
- **scroll**: Scroll the page vertically
- **wait**: Wait for specified milliseconds
- **done**: Signal task completion (success or failure)

## Project Structure

```
src/
├── agent/
│   ├── actionExecutor.ts    # Executes actions in the browser
│   ├── actionSchema.ts      # TypeScript types for actions
│   ├── agentContext.ts      # Memory/context management
│   ├── agentLoop.ts         # Main automation loop
│   ├── agentPrompt.ts       # Prompt template for Gemini
│   └── modelClient.ts       # Gemini API integration
├── config.ts                # Configuration settings
└── main.ts                  # Entry point

screenshots/                 # Auto-generated screenshots
```

## Technical Details

### Bounding Box Detection

The agent uses Gemini 2.0's object detection capabilities:

1. Model identifies UI elements and returns bounding boxes
2. Coordinates are normalized to [0, 1000] scale
3. System calculates center point of each element
4. Coordinates are scaled to actual viewport dimensions
5. Agent clicks precisely in the center of target elements

### Memory System

Each iteration stores:
- Step number
- Model's reasoning
- Actions taken
- Screenshot

This context is passed to subsequent iterations, allowing the agent to:
- Avoid repeating actions
- Build on previous progress
- Handle multi-step workflows

### JSON Response Mode

Uses Gemini's structured JSON output for reliable parsing:
```typescript
{
  "reasoning": "Explanation of what the model sees and plans",
  "actions": [
    {
      "type": "click",
      "x": 500,
      "y": 300,
      "boundingBox": { "ymin": 250, "xmin": 400, "ymax": 350, "xmax": 600 }
    }
  ]
}
```

## Development

### Run in Development Mode

```bash
npx tsx src/main.ts "<url>" "<goal>"
```

## Resources

- [Bounding Box Detection Guide](https://ai.google.dev/gemini-api/docs/image-understanding?lang=node#python_4)