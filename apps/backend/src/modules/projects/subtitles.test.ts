import { describe, expect, it } from "vitest";
import { srt, ass } from "./subtitles.js";
import type { Project } from "../../services/phase2Storage.js";

const project = {
  id: "p1", title: "Test", status: "draft", preset: "instagram_reels",
  voiceover: { provider: "mock", voice: "default", language: "Hindi", speed: 1 },
  createdAt: "", updatedAt: "",
  scenes: [{ id:"s1", title:"Scene", description:"", prompt:"", voiceoverText:"नमस्ते दुनिया", onscreenText:"Hello", duration:3, order:1, status:"draft" }]
} as Project;

describe("subtitle generation", () => {
  it("creates timed SRT with Unicode text", () => {
    expect(srt(project)).toContain("नमस्ते दुनिया");
    expect(srt(project)).toContain("00:00:00,000 --> 00:00:03,000");
  });
  it("creates ASS with Unicode and a Devanagari style", () => {
    expect(ass(project)).toContain("Devanagari Sangam MN");
    expect(ass(project)).toContain("नमस्ते दुनिया");
  });
});
