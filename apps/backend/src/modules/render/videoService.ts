import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { assets, type Project, type Scene } from "../../services/phase2Storage.js";

export class RenderError extends Error {}

function ffmpegAvailable() {
  return new Promise<boolean>((resolve) => {
    const check = spawn("ffmpeg", ["-version"]);
    check.on("error", () => resolve(false));
    check.on("close", (code) => resolve(code === 0));
  });
}

async function run(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args]);
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolve() : reject(new Error(stderr || `FFmpeg exited ${code}`)));
  });
}

async function hasAudio(file: string) {
  return new Promise<boolean>((resolve) => {
    const probe = spawn("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", file]);
    let output = "";
    probe.stdout.on("data", (chunk) => { output += chunk.toString(); });
    probe.on("close", (code) => resolve(code === 0 && output.trim().length > 0));
  });
}

async function mediaDuration(file: string) {
  return new Promise<number>((resolve, reject) => {
    const probe = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file]);
    let output = "";
    let error = "";
    probe.stdout.on("data", (chunk) => { output += chunk.toString(); });
    probe.stderr.on("data", (chunk) => { error += chunk.toString(); });
    probe.on("error", reject);
    probe.on("close", (code) => {
      if (code !== 0) { reject(new Error(error || `ffprobe exited ${code}`)); return; }
      const duration = Number(output.trim());
      resolve(Number.isFinite(duration) ? duration : 0);
    });
  });
}

async function magick(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn("magick", args);
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolve() : reject(new Error(stderr || `ImageMagick exited ${code}`)));
  });
}

async function createBackdrop(file: string, width: number, height: number, title: string) {
  const font = /[\u0900-\u097F]/.test(title) ? "/System/Library/Fonts/Supplemental/DevanagariMT.ttc" : "/System/Library/Fonts/Supplemental/Arial.ttf";
  await magick([
    "-size", `${width}x${height}`, "gradient:#111827-#312e81",
    "-fill", "#6366f1", "-draw", `circle ${width * 0.82},${height * 0.18} ${width * 0.82},${height * 0.05}`,
    "-fill", "white", "-font", font, "-gravity", "center", "-pointsize", width > 1500 ? "92" : "72",
    "-annotate", "+0-120", title,
    "-fill", "#c7d2fe", "-pointsize", width > 1500 ? "48" : "38",
    "-annotate", "+0+80", "AI Video Maker",
    file
  ]);
}

async function createOverlay(file: string, text: string, width: number) {
  const font = /[\u0900-\u097F]/.test(text) ? "/System/Library/Fonts/Supplemental/DevanagariMT.ttc" : "/System/Library/Fonts/Supplemental/Arial.ttf";
  await magick([
    "-size", `${width}x300`, "xc:none",
    "-fill", "#050816CC", "-draw", `roundrectangle 48,45 ${width - 48},255 28,28`,
    "-fill", "#818cf8", "-draw", `roundrectangle 48,45 72,255 12,12`,
    "-fill", "white", "-font", font, "-gravity", "west", "-pointsize", width > 1500 ? "58" : "48",
    "-annotate", "+96+0", text,
    file
  ]);
}

async function createSubtitleOverlay(file: string, text: string, width: number) {
  if (!text) { await magick(["-size", `${width}x220`, "xc:none", file]); return; }
  const font = /[\u0900-\u097F]/.test(text) ? "/System/Library/Fonts/Supplemental/DevanagariMT.ttc" : "/System/Library/Fonts/Supplemental/Arial.ttf";
  await magick([
    "-size", `${width}x220`, "xc:none",
    "-fill", "#050816CC", "-draw", `roundrectangle 48,25 ${width - 48},195 24,24`,
    "-fill", "white", "-font", font, "-gravity", "center", "-pointsize", width > 1500 ? "42" : "36",
    "-annotate", "+0+0", text,
    file
  ]);
}

async function createMockVoice(text: string, file: string) {
  const aiff = file.replace(/\.wav$/, ".aiff");
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const voice = hasDevanagari ? "Lekha" : "Samantha";
  await new Promise<void>((resolve, reject) => {
    const say = spawn("/usr/bin/say", ["-v", voice, "-o", aiff, text]);
    say.on("error", reject);
    say.on("close", (code) => code === 0 ? resolve() : reject(new Error(`macOS say exited ${code}`)));
  });
  await run(["-i", aiff, "-ar", "44100", "-ac", "1", file]);
  await fs.rm(aiff, { force: true });
}

async function createElevenLabsVoice(text: string, file: string, projectVoice: string) {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId = projectVoice && projectVoice !== "default" ? projectVoice : process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!key || !voiceId) throw new RenderError("ElevenLabs voiceover requires ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID.");

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2" })
  });
  if (!response.ok) throw new RenderError(`ElevenLabs voice generation failed (${response.status}).`);
  await fs.writeFile(file, Buffer.from(await response.arrayBuffer()));
}

async function makeBase(asset: Awaited<ReturnType<typeof assets.get>>, backdrop: string, baseFile: string, width: number, height: number, duration: number) {
  const scale = `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`;
  if (asset?.kind === "image") {
    const frames = Math.max(30, Math.round(duration * 30));
    const kenBurns = `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2},zoompan=z='min(zoom+0.00045,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=30`;
    await run(["-loop", "1", "-i", path.resolve(process.cwd(), asset.relativePath), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", String(duration), "-vf", kenBurns, "-r", "30", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", baseFile]);
  } else if (asset?.kind === "video") {
    const input = path.resolve(process.cwd(), asset.relativePath);
    if (await hasAudio(input)) {
      await run(["-i", input, "-t", String(duration), "-vf", `${scale},eq=saturation=1.05`, "-r", "30", "-map", "0:v", "-map", "0:a?", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", baseFile]);
    } else {
      await run(["-i", input, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", String(duration), "-vf", `${scale},eq=saturation=1.05`, "-r", "30", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", baseFile]);
    }
  } else {
    await run(["-loop", "1", "-i", backdrop, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", String(duration), "-vf", scale, "-r", "30", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", baseFile]);
  }
}

export async function renderProject(project: Project) {
  if (!await ffmpegAvailable()) throw new RenderError("FFmpeg is not installed or not on PATH. Install it with: brew install ffmpeg");
  const workDir = path.resolve(process.cwd(), "renders", `${project.id}-work`);
  const outputDir = path.resolve(process.cwd(), "renders");
  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(outputDir, { recursive: true });
  const portrait = project.preset !== "landscape";
  const width = portrait ? 1080 : 1920;
  const height = portrait ? 1920 : 1080;
  const sceneFiles: string[] = [];
  const scenes = [...project.scenes].sort((a,b) => a.order-b.order).filter((scene) =>
    scene.title.trim().toLowerCase() !== "new scene" &&
    Boolean(scene.description.trim() || scene.prompt.trim() || scene.voiceoverText.trim() || scene.onscreenText.trim() || scene.assetId)
  );
  if (scenes.length === 0) throw new RenderError("Add at least one real scene before rendering.");
  const allAssets = (await assets.list()).filter((asset) => asset.kind !== "audio");
  const projectAssets = allAssets.filter((asset) => asset.projectId === project.id);
  const availableAssets = projectAssets.length > 0 ? projectAssets : allAssets;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const baseFile = path.join(workDir, `base-${i}.mp4`);
    const compositedFile = path.join(workDir, `composite-${i}.mp4`);
    const sceneFile = path.join(workDir, `scene-${i}.mp4`);
    const backdrop = path.join(workDir, `backdrop-${i}.png`);
    const overlay = path.join(workDir, `overlay-${i}.png`);
    await createBackdrop(backdrop, width, height, scene.title || `Scene ${i+1}`);
    await createOverlay(overlay, scene.onscreenText || scene.title || `Scene ${i+1}`, width);

    let voicePath: string | undefined;
    if (scene.voiceoverAssetId) {
      const voiceAsset = await assets.get(scene.voiceoverAssetId);
      if (voiceAsset) voicePath = path.resolve(process.cwd(), voiceAsset.relativePath);
    } else if (scene.voiceoverText) {
      voicePath = path.join(workDir, `mock-voice-${i}.wav`);
      if (project.voiceover.provider === "elevenlabs") {
        const mp3Path = path.join(workDir, `elevenlabs-voice-${i}.mp3`);
        await createElevenLabsVoice(scene.voiceoverText, mp3Path, project.voiceover.voice);
        voicePath = mp3Path;
      } else {
        await createMockVoice(scene.voiceoverText, voicePath);
      }
    }

    const narrationDuration = voicePath ? await mediaDuration(voicePath) : 0;
    // Narration should determine the scene length; fixed 5-second scenes otherwise
    // create avoidable silence whenever a voice finishes early.
    const sceneDuration = narrationDuration > 0
      ? Math.ceil((narrationDuration + 0.35) * 30) / 30
      : scene.duration;

    let asset = scene.assetId ? await assets.get(scene.assetId) : undefined;
    if (!asset && availableAssets.length > 0) asset = availableAssets[i % availableAssets.length];
    await makeBase(asset, backdrop, baseFile, width, height, sceneDuration);

    const subtitle = path.join(workDir, `subtitle-${i}.png`);
    await createSubtitleOverlay(subtitle, project.subtitlesEnabled ? (scene.voiceoverText || scene.onscreenText) : "", width);
    if (project.subtitlesEnabled) {
      await run(["-i", baseFile, "-i", overlay, "-i", subtitle, "-filter_complex", "[0:v][1:v]overlay=(W-w)/2:H-h-100[tmp];[tmp][2:v]overlay=(W-w)/2:H-h-340[v]", "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-t", String(sceneDuration), compositedFile]);
    } else {
      await run(["-i", baseFile, "-i", overlay, "-filter_complex", "[0:v][1:v]overlay=(W-w)/2:H-h-100[v]", "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-t", String(sceneDuration), compositedFile]);
    }

    if (voicePath) {
      await run(["-i", compositedFile, "-i", voicePath, "-filter_complex", `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1[basea];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${project.voiceVolume ?? 1},apad,atrim=duration=${sceneDuration}[voicea];[basea][voicea]amix=inputs=2:duration=first:normalize=0[a]`, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-t", String(sceneDuration), sceneFile]);
    } else {
      await fs.copyFile(compositedFile, sceneFile);
    }
    sceneFiles.push(sceneFile);
  }

  const listFile = path.join(workDir, "concat.txt");
  await fs.writeFile(listFile, sceneFiles.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n"));
  const output = path.join(outputDir, `${project.id}.mp4`);
  const concatenated = path.join(workDir, "concatenated.mp4");
  await run(["-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", "-movflags", "+faststart", concatenated]);
  const musicAsset = project.backgroundMusicAssetId ? await assets.get(project.backgroundMusicAssetId) : undefined;
  if (musicAsset) {
    const music = path.resolve(process.cwd(), musicAsset.relativePath);
    const total = scenes.reduce((sum, scene) => sum + scene.duration, 0);
    await run(["-i", concatenated, "-stream_loop", "-1", "-i", music, "-t", String(total), "-filter_complex", `[1:a]volume=${project.musicVolume ?? 0.15},afade=t=in:d=1,afade=t=out:st=${Math.max(0,total-2)}:d=2[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]`, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-movflags", "+faststart", output]);
  } else {
    await fs.copyFile(concatenated, output);
  }
  await fs.rm(workDir, { recursive: true, force: true });
  return `renders/${project.id}.mp4`;
}
