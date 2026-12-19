import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "../config/env.js";

export interface ContentRecord {
  id: string;
  title: string;
  status: "draft" | "awaiting_review" | "approved";
  planner: unknown;
  result: unknown;
  provider: string;
  createdAt: string;
  updatedAt: string;
}

const filePath = path.resolve(process.cwd(), "data", "content.json");

const contentSchema = new mongoose.Schema<ContentRecord>({
  id: { type: String, required: true, unique: true },
  title: String,
  status: { type: String, enum: ["draft", "awaiting_review", "approved"], default: "draft" },
  planner: mongoose.Schema.Types.Mixed,
  result: mongoose.Schema.Types.Mixed,
  provider: String,
  createdAt: String,
  updatedAt: String
});
const ContentModel = mongoose.models.Content || mongoose.model<ContentRecord>("Content", contentSchema);
let mongoReady = false;

async function ensureFile() {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try { await fs.access(filePath); } catch { await fs.writeFile(filePath, "[]"); }
}

export async function initStorage() {
  if (!env.mongoUri) return;
  try {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 1500 });
    mongoReady = true;
    console.log("MongoDB persistence enabled");
  } catch {
    console.warn("MongoDB unavailable; using local JSON persistence");
  }
}

async function fileRecords(): Promise<ContentRecord[]> {
  await ensureFile();
  return JSON.parse(await fs.readFile(filePath, "utf8")) as ContentRecord[];
}

export async function listRecords() {
  return mongoReady ? await ContentModel.find().sort({ createdAt: -1 }).lean() : await fileRecords();
}

export async function saveRecord(record: ContentRecord) {
  if (mongoReady) {
    await ContentModel.updateOne({ id: record.id }, record, { upsert: true });
  } else {
    const records = await fileRecords();
    const index = records.findIndex((item) => item.id === record.id);
    if (index >= 0) records[index] = record; else records.push(record);
    await fs.writeFile(filePath, JSON.stringify(records, null, 2));
  }
  return record;
}

export async function clearRecords() {
  if (mongoReady) {
    await ContentModel.deleteMany({});
  } else {
    await ensureFile();
    await fs.writeFile(filePath, "[]");
  }
}
