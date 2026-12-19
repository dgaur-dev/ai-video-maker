import { Router } from "express";
import { projects } from "../../services/phase2Storage.js";
import { renderProject, RenderError } from "./videoService.js";
import { writeSubtitleAssets } from "../projects/subtitles.js";

export const renderRouter = Router();

renderRouter.post("/:projectId", async (req, res, next) => {
  try {
    const project = await projects.get(req.params.projectId);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    if (project.scenes.length === 0) { res.status(400).json({ error: "Add at least one scene before rendering" }); return; }
    const processing = { ...project, status: "processing" as const, updatedAt: new Date().toISOString() };
    await projects.save(processing);
    try {
      const outputPath = await renderProject(processing);
      await writeSubtitleAssets(processing);
      const ready = { ...processing, status: "ready_for_review" as const, outputPath, updatedAt: new Date().toISOString() };
      await projects.save(ready);
      res.status(201).json(ready);
    } catch (error) {
      await projects.save({ ...processing, status: "draft", updatedAt: new Date().toISOString() });
      throw error;
    }
  } catch (error) {
    if (error instanceof RenderError) res.status(503).json({ error: error.message });
    else res.status(500).json({ error: error instanceof Error ? error.message : "Rendering failed" });
  }
});
