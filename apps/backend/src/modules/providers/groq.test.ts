import { describe, expect, it } from "vitest";

describe("Groq provider", () => {
  it("returns a mock plan when no usable API key is configured", async () => {
    process.env.GROQ_API_KEY = "";
    const { generatePlan } = await import("./groq.js");
    const plan = await generatePlan({
      category: "course_promotion",
      platform: "instagram",
      language: "English",
      duration: 30,
      tone: "professional",
      audience: "beginners"
    });
    expect(plan.provider).toBe("mock");
    expect(plan.title).toBeTruthy();
    expect(plan.scenes).toHaveLength(3);
  });
});
