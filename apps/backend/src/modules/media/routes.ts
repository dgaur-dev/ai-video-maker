import { Router } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { assets } from "../../services/phase2Storage.js";

export const mediaRouter = Router();
const uploadRoot = path.resolve(process.cwd(), "uploads");
mkdirSync(uploadRoot, { recursive: true });
export const allowedMediaTypes = new Map([
  ["video/mp4", "video"], ["video/quicktime", "video"],
  ["image/jpeg", "image"], ["image/png", "image"],
  ["audio/mpeg", "audio"], ["audio/wav", "audio"], ["audio/x-wav", "audio"], ["audio/mp4", "audio"]
] as const);

const upload = multer({
  dest: uploadRoot,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedMediaTypes.has(file.mimetype as "video/mp4")) return callback(new Error("Unsupported media type"));
    callback(null, true);
  }
});

mediaRouter.post("/", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new Error("A file is required");
    const kind = allowedMediaTypes.get(req.file.mimetype as "video/mp4");
    if (!kind) throw new Error("Unsupported media type");
    const projectId = req.body.projectId ? z.string().parse(req.body.projectId) : undefined;
    const extension = path.extname(req.file.originalname).toLowerCase() || ({ video: ".mp4", image: ".img", audio: ".mp3" }[kind]);
    const finalName = `${randomUUID()}${extension}`;
    await fs.mkdir(uploadRoot, { recursive: true });
    await fs.rename(req.file.path, path.join(uploadRoot, finalName));
    const record = await assets.save({
      id: randomUUID(),
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      kind,
      projectId,
      relativePath: `uploads/${finalName}`,
      createdAt: new Date().toISOString()
    });
    res.status(201).json(record);
  } catch (error) { next(error); }
});

mediaRouter.get("/", async (_req, res, next) => {
  try { res.json(await assets.list()); } catch (error) { next(error); }
});

mediaRouter.delete("/:id", async (req, res, next) => {
  try {
    const asset = await assets.get(req.params.id);
    if (!asset) { res.status(404).json({ error: "Asset not found" }); return; }
    await fs.rm(path.resolve(process.cwd(), asset.relativePath), { force: true });
    await assets.remove(asset.id);
    res.status(204).end();
  } catch (error) { next(error); }
});
