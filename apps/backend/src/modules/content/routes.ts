import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generatePlan } from "../providers/groq.js";
import { clearRecords, saveRecord } from "../../services/storage.js";
import { listRecords } from "../../services/storage.js";

export const contentRouter = Router();

contentRouter.get("/", async (_req, res, next) => {
  try { res.json(await listRecords()); } catch (error) { next(error); }
});

contentRouter.delete("/all", async (_req, res, next) => {
  try {
    await clearRecords();
    res.json({ cleared: "content" });
  } catch (error) { next(error); }
});

const plannerSchema = z.object({
  category: z.enum(["course_promotion", "educational", "coding_tips", "ai_news", "institute_promotion", "admission_campaign"]),
  platform: z.enum(["instagram", "youtube", "website"]),
  language: z.enum(["Hindi", "English", "Hinglish"]),
  duration: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)]),
  tone: z.enum(["educational", "professional", "energetic", "promotional", "inspirational"]),
  audience: z.enum(["school_students", "college_students", "working_professionals", "beginners"])
});

contentRouter.post("/generate", async (req, res, next) => {
  try {
    const input = plannerSchema.parse(req.body);
    const result = await generatePlan(input);
    const now = new Date().toISOString();
    const record = {
      id: randomUUID(),
      title: String(result.title || "Untitled content"),
      status: "draft" as const,
      planner: input,
      result,
      provider: String(result.provider),
      createdAt: now,
      updatedAt: now
    };
    await saveRecord(record);
    res.status(201).json(record);
  } catch (error) {
    next(error);
  }
});
