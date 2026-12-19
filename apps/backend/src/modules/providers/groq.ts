import { env } from "../../config/env.js";

export interface PlannerInput {
  category: string;
  platform: string;
  language: string;
  duration: number;
  tone: string;
  audience: string;
}

const mockScript = (input: PlannerInput) => ({
  idea: `A ${input.tone} ${input.category} concept for ${input.audience}`,
  title: "Start your learning journey",
  hook: "What if you could turn technology curiosity into career-ready skills?",
  script: "Opening: introduce the learning journey. Middle: explain the practical, project-led curriculum. Closing: invite learners to enquire and take the next step.",
  scenes: [
    { order: 1, visual: "Bold institute branding and a welcoming classroom scene", voiceover: "Your journey into technology can start today.", onscreenText: "Learn by building" },
    { order: 2, visual: "Coding, AI, and Generative AI project imagery", voiceover: "Build practical skills through guided projects.", onscreenText: "Practical skills" },
    { order: 3, visual: "Contact and course enquiry call to action", voiceover: "Enquire to find the right course.", onscreenText: "Enquire now" }
  ],
  voiceoverText: "Your journey into technology can start today. Build practical skills through guided projects. Enquire to find the right course.",
  onscreenText: ["Learn by building", "Practical skills", "Enquire now"],
  caption: "Learn technology with practical, project-led training.",
  hashtags: ["#Learning", "#AIEducation", "#LearnCoding", "#GenerativeAI"],
  cta: "Enquire now to learn about available courses."
});

export async function generatePlan(input: PlannerInput) {
  if (!env.groqApiKey) return { provider: "mock", mode: "mock", ...mockScript(input) };

  const prompt = `Create concise marketing content for a learning institution.
Return valid JSON with keys: idea,title,hook,script,scenes,voiceoverText,onscreenText,caption,hashtags,cta.
Category: ${input.category}; platform: ${input.platform}; language: ${input.language}; duration: ${input.duration}s; tone: ${input.tone}; audience: ${input.audience}.
Do not invent student testimonials, achievements, placement statistics, certifications, or business claims. Scenes should be an array of {order,visual,voiceover,onscreenText}.`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.groqTimeoutMs);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.groqApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.groqModel,
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a careful marketing content writer. Return only valid JSON." },
          { role: "user", content: prompt }
        ]
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Groq returned ${response.status}: ${await response.text()}`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("Groq returned no content");
    return { provider: "groq", mode: "real", ...JSON.parse(content) };
  } catch (error) {
    return {
      provider: "mock",
      mode: "fallback",
      providerError: error instanceof Error ? error.message : "Groq generation unavailable",
      ...mockScript(input)
    };
  } finally {
    clearTimeout(timeout);
  }
}
