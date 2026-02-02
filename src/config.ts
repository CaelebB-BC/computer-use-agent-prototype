import dotenv from "dotenv";

dotenv.config();

type Config = {
  viewportWidth: number;
  viewportHeight: number;
  headless: boolean;
  maxIterations: number;
  screenshotDelay: number;
  slowMo: number;
  geminiApiKey: string;
  geminiModel: string;
};

const config: Config = {
  viewportWidth: 1280,
  viewportHeight: 720,
  headless: false,
  maxIterations: 100,
  screenshotDelay: 1000,
  slowMo: 1000,
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: "gemini-2.0-flash",
};

export { config };
