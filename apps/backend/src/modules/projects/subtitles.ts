import fs from "node:fs/promises";
import path from "node:path";
import { type Project } from "../../services/phase2Storage.js";

function timestamp(seconds: number, comma = false) {
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const base = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${comma ? "," : "."}${String(ms).padStart(3, "0")}`;
  return base;
}

export function srt(project: Project) {
  let start = 0;
  return [...project.scenes].sort((a,b) => a.order-b.order).map((scene, index) => {
    const end = start + scene.duration;
    const block = `${index + 1}\n${timestamp(start, true)} --> ${timestamp(end, true)}\n${scene.voiceoverText || scene.onscreenText}\n`;
    start = end;
    return block;
  }).join("\n");
}

export function ass(project: Project) {
  let start = 0;
  const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Devanagari Sangam MN,52,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,3,1,2,70,70,180,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const events = [...project.scenes].sort((a,b) => a.order-b.order).map((scene) => {
    const end = start + scene.duration;
    const assTime = (seconds: number) => {
      const cs = Math.round((seconds - Math.floor(seconds)) * 100);
      const total = Math.floor(seconds);
      return `${Math.floor(total / 3600)}:${String(Math.floor((total % 3600) / 60)).padStart(2,"0")}:${String(total % 60).padStart(2,"0")}.${String(cs).padStart(2,"0")}`;
    };
    const event = `Dialogue: 0,${assTime(start)},${assTime(end)},Default,,0,0,0,,${scene.voiceoverText || scene.onscreenText}`;
    start = end;
    return event;
  }).join("\n");
  return header + events;
}

export async function writeSubtitleAssets(project: Project) {
  const dir = path.resolve(process.cwd(), "renders", project.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "subtitles.srt"), srt(project), "utf8");
  await fs.writeFile(path.join(dir, "subtitles.ass"), ass(project), "utf8");
  return { srt: `renders/${project.id}/subtitles.srt`, ass: `renders/${project.id}/subtitles.ass` };
}
