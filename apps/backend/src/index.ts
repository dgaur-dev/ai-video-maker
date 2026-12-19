import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler } from "./middleware/errors.js";
import { initStorage } from "./services/storage.js";

await initStorage();

const app = express();
app.use(cors({ origin: env.frontendOrigin }));
app.use(express.json({ limit: "1mb" }));
app.use("/media-files", express.static(path.resolve(process.cwd(), "uploads")));
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));
app.use("/renders", express.static(path.resolve(process.cwd(), "renders")));
app.get("/api/health", (_req, res) => res.json({ ok: true, groqConfigured: Boolean(env.groqApiKey) }));
app.use("/api", apiRouter);
app.use(errorHandler);

app.listen(env.port, () => console.log(`AI Video Maker backend running at http://localhost:${env.port}`));
