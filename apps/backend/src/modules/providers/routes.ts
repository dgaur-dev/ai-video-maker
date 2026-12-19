import { Router } from "express";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { assets } from "../../services/phase2Storage.js";

export const providersRouter = Router();

providersRouter.post("/video/generate", (req, res, next) => {
  try {
    z.object({ scriptId: z.string().optional(), prompt: z.string().min(3) }).parse(req.body);
    res.status(202).json({
      provider: "mock",
      status: "completed",
      assetUrl: null,
      message: "Mock video generation completed. Configure a real video provider in a later phase."
    });
  } catch (error) { next(error); }
});

providersRouter.post("/voice/generate", (req, res, next) => {
  void (async () => {
    try {
      const input = z.object({
        text: z.string().min(3), language: z.enum(["Hindi", "English", "Hinglish"]),
        voice: z.string().optional(), model: z.string().optional(), projectId: z.string().optional(), sceneId: z.string().optional()
      }).parse(req.body);
      const key = process.env.ELEVENLABS_API_KEY?.trim();
      const uploadRoot = path.resolve(process.cwd(), "uploads");
      await fs.mkdir(uploadRoot, { recursive: true });
      if (!key) {
        const fileName = `${randomUUID()}.wav`;
        const filePath = path.join(uploadRoot, fileName);
        const aiffPath = filePath.replace(/\.wav$/, ".aiff");
        const hasDevanagari = /[\u0900-\u097F]/.test(input.text);
        const voice = hasDevanagari ? "Lekha" : "Samantha";
        await new Promise<void>((resolve, reject) => {
          const say = spawn("/usr/bin/say", ["-v", voice, "-o", aiffPath, input.text]);
          say.on("error", reject);
          say.on("close", (code) => code === 0 ? resolve() : reject(new Error(`macOS say exited ${code}`)));
        });
        await new Promise<void>((resolve, reject) => {
          const convert = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", aiffPath, "-ar", "44100", "-ac", "1", filePath]);
          convert.on("error", reject);
          convert.on("close", (code) => code === 0 ? resolve() : reject(new Error(`Voice conversion exited ${code}`)));
        });
        await fs.rm(aiffPath, { force: true });
        const stat = await fs.stat(filePath);
        const asset = await assets.save({ id: randomUUID(), originalName: `mock-voice-${input.sceneId || "audio"}.wav`, mimeType: "audio/wav", size: stat.size, kind: "audio", projectId: input.projectId, relativePath: `uploads/${fileName}`, createdAt: new Date().toISOString() });
        res.status(202).json({ provider: "mock", status: "completed", assetId: asset.id, audioUrl: `/media-files/${fileName}`, message: "Mock voiceover generated locally with macOS speech synthesis." });
        return;
      }
      const voiceId = input.voice || process.env.ELEVENLABS_VOICE_ID;
      if (!voiceId) { res.status(400).json({ error: "ELEVENLABS_VOICE_ID is required for ElevenLabs generation" }); return; }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      let response: Response;
      try {
        response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
          method: "POST",
          headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
          body: JSON.stringify({ text: input.text, model_id: input.model || "eleven_multilingual_v2" }),
          signal: controller.signal
        });
      } finally { clearTimeout(timeout); }
      if (!response.ok) { res.status(502).json({ error: `ElevenLabs returned ${response.status}` }); return; }
      const bytes = Buffer.from(await response.arrayBuffer());
      const fileName = `${randomUUID()}.mp3`;
      await fs.writeFile(path.join(uploadRoot, fileName), bytes);
      const asset = await assets.save({ id: randomUUID(), originalName: `elevenlabs-voice-${input.sceneId || "audio"}.mp3`, mimeType: "audio/mpeg", size: bytes.length, kind: "audio", projectId: input.projectId, relativePath: `uploads/${fileName}`, createdAt: new Date().toISOString() });
      res.status(202).json({ provider: "elevenlabs", status: "completed", assetId: asset.id, audioUrl: `/media-files/${fileName}` });
    } catch (error) { next(error); }
  })();
});
