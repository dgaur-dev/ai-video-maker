import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { listRecords } from "../../services/storage.js";
import { projects, type Project, type Scene } from "../../services/phase2Storage.js";
import { srt, ass, writeSubtitleAssets } from "./subtitles.js";

export const projectsRouter = Router();

projectsRouter.get("/", async (_req, res, next) => {
  try { res.json(await projects.list()); } catch (error) { next(error); }
});

projectsRouter.delete("/all", async (_req, res, next) => {
  try {
    await projects.removeAll();
    res.json({ cleared: "projects" });
  } catch (error) { next(error); }
});

projectsRouter.get("/:id", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(project);
  } catch (error) { next(error); }
});

projectsRouter.get("/:id/subtitles/:format", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    if (req.params.format === "srt") { res.type("application/x-subrip").send(srt(project)); return; }
    if (req.params.format === "ass") { res.type("text/plain").send(ass(project)); return; }
    res.status(400).json({ error: "Format must be srt or ass" });
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/subtitles/generate", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(await writeSubtitleAssets(project));
  } catch (error) { next(error); }
});

projectsRouter.post("/from-content/:contentId", async (req, res, next) => {
  try {
    const record = (await listRecords()).find((item) => item.id === req.params.contentId);
    if (!record) { res.status(404).json({ error: "Content project not found" }); return; }
    const result = record.result as { scenes?: Array<{ visual?: string; voiceover?: string; onscreenText?: string }> };
    const scenes: Scene[] = (result.scenes || []).map((scene, index) => ({
      id: randomUUID(), title: `Scene ${index + 1}`, description: scene.visual || "",
      prompt: scene.visual || "", voiceoverText: scene.voiceover || "", onscreenText: String(scene.onscreenText || ""),
      duration: 5, order: index + 1, status: "draft"
    }));
    const now = new Date().toISOString();
    const project: Project = {
      id: randomUUID(), contentId: record.id, title: record.title, status: "draft", scenes,
      preset: "instagram_reels", voiceover: { provider: "mock", voice: "default", language: "English", speed: 1 },
      createdAt: now, updatedAt: now
    };
    res.status(201).json(await projects.save(project));
  } catch (error) { next(error); }
});

const sceneSchema = z.object({
  id: z.string(), title: z.string(), description: z.string(), prompt: z.string(),
  voiceoverText: z.string(), onscreenText: z.string(), duration: z.number().min(1).max(120),
  assetId: z.string().optional(), voiceoverAssetId: z.string().optional(), order: z.number().int().positive(), status: z.enum(["draft", "generating", "ready", "failed"])
});

projectsRouter.put("/:id", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const body = z.object({
      title: z.string().optional(), preset: z.enum(["instagram_reels", "youtube_shorts", "landscape"]).optional(),
      status: z.enum(["draft", "processing", "ready_for_review", "approved", "exported", "rejected"]).optional(),
      scenes: z.array(sceneSchema).optional(),
      voiceover: z.object({ provider: z.enum(["mock", "elevenlabs"]), voice: z.string(), language: z.enum(["Hindi", "English", "Hinglish"]), speed: z.number().min(0.5).max(2) }).optional()
      ,
      backgroundMusicAssetId: z.string().optional(),
      voiceVolume: z.number().min(0).max(3).optional(),
      musicVolume: z.number().min(0).max(3).optional(),
      subtitlesEnabled: z.boolean().optional()
    }).parse(req.body);
    const updated: Project = { ...project, ...body, updatedAt: new Date().toISOString() };
    res.json(await projects.save(updated));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/scenes", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const scene = z.object({
      title: z.string().default("New scene"), description: z.string().default(""),
      prompt: z.string().default(""), voiceoverText: z.string().default(""),
      onscreenText: z.string().default(""), duration: z.number().min(1).max(120).default(5),
      assetId: z.string().optional()
    }).parse(req.body);
    const created: Scene = { id: randomUUID(), ...scene, order: project.scenes.length + 1, status: "draft" };
    const updated = { ...project, scenes: [...project.scenes, created], updatedAt: new Date().toISOString() };
    res.status(201).json(await projects.save(updated));
  } catch (error) { next(error); }
});

projectsRouter.delete("/:id/scenes/:sceneId", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const scenes = project.scenes.filter((scene) => scene.id !== req.params.sceneId).map((scene, index) => ({ ...scene, order: index + 1 }));
    res.json(await projects.save({ ...project, scenes, updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/scenes/reorder", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const { sceneId, direction } = z.object({ sceneId: z.string(), direction: z.enum(["up", "down"]) }).parse(req.body);
    const scenes = [...project.scenes].sort((a, b) => a.order - b.order);
    const index = scenes.findIndex((scene) => scene.id === sceneId);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= scenes.length) { res.status(400).json({ error: "Scene cannot move that direction" }); return; }
    [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
    scenes.forEach((scene, order) => { scene.order = order + 1; });
    res.json(await projects.save({ ...project, scenes, updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/scenes/:sceneId/regenerate", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const scenes = project.scenes.map((scene) => scene.id === req.params.sceneId ? { ...scene, status: "ready" as const } : scene);
    res.json(await projects.save({ ...project, scenes, updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/approve", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(await projects.save({ ...project, status: "approved", updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/reject", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(await projects.save({ ...project, status: "draft", updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});

projectsRouter.post("/:id/exported", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.id);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(await projects.save({ ...project, status: "exported", updatedAt: new Date().toISOString() }));
  } catch (error) { next(error); }
});
