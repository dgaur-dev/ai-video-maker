import fs from "node:fs/promises";
import path from "node:path";

export type SceneStatus = "draft" | "generating" | "ready" | "failed";
export interface Scene {
  id: string;
  title: string;
  description: string;
  prompt: string;
  voiceoverText: string;
  onscreenText: string;
  duration: number;
  assetId?: string;
  order: number;
  status: SceneStatus;
  voiceoverAssetId?: string;
}
export interface Asset {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  kind: "video" | "image" | "audio";
  projectId?: string;
  relativePath: string;
  createdAt: string;
}
export interface Project {
  id: string;
  contentId?: string;
  title: string;
  status: "draft" | "processing" | "ready_for_review" | "approved" | "exported" | "rejected";
  scenes: Scene[];
  preset: "instagram_reels" | "youtube_shorts" | "landscape";
  voiceover: { provider: "mock" | "elevenlabs"; voice: string; language: "Hindi" | "English" | "Hinglish"; speed: number };
  backgroundMusicAssetId?: string;
  voiceVolume?: number;
  musicVolume?: number;
  subtitlesEnabled?: boolean;
  outputPath?: string;
  createdAt: string;
  updatedAt: string;
}

const dataDir = path.resolve(process.cwd(), "data");
const projectsFile = path.join(dataDir, "projects.json");
const assetsFile = path.join(dataDir, "assets.json");

async function ensure(file: string) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  try { await fs.access(file); } catch { await fs.writeFile(file, "[]"); }
}
async function read<T>(file: string): Promise<T[]> {
  await ensure(file);
  return JSON.parse(await fs.readFile(file, "utf8")) as T[];
}
async function write<T>(file: string, records: T[]) {
  await ensure(file);
  await fs.writeFile(file, JSON.stringify(records, null, 2));
}
export const projects = {
  list: () => read<Project>(projectsFile),
  get: async (id: string) => (await read<Project>(projectsFile)).find((item) => item.id === id),
  save: async (record: Project) => {
    const records = await read<Project>(projectsFile);
    const index = records.findIndex((item) => item.id === record.id);
    if (index >= 0) records[index] = record; else records.push(record);
    await write(projectsFile, records);
    return record;
  },
  remove: async (id: string) => write(projectsFile, (await read<Project>(projectsFile)).filter((item) => item.id !== id)),
  removeAll: async () => write(projectsFile, [])
};
export const assets = {
  list: () => read<Asset>(assetsFile),
  get: async (id: string) => (await read<Asset>(assetsFile)).find((item) => item.id === id),
  save: async (record: Asset) => {
    const records = await read<Asset>(assetsFile);
    records.push(record);
    await write(assetsFile, records);
    return record;
  },
  remove: async (id: string) => write(assetsFile, (await read<Asset>(assetsFile)).filter((item) => item.id !== id))
};
