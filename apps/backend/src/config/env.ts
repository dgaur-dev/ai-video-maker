import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Workspace scripts may run with the backend or repository directory as cwd.
// Resolve the repository .env from this source file, with cwd fallbacks.
const sourceDir = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.resolve(sourceDir, "../../../../.env"),
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env")
];
const envFile = candidates.find((candidate) => fs.existsSync(candidate));
if (envFile) dotenv.config({ path: envFile });

export const env = {
  port: Number(process.env.PORT || 4100),
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:5175",
  mongoUri: process.env.MONGODB_URI,
  groqApiKey: process.env.GROQ_API_KEY,
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  groqTimeoutMs: Number(process.env.GROQ_API_TIMEOUT_MS || 30000)
};
