import { describe, expect, it } from "vitest";
import { allowedMediaTypes } from "./routes.js";

describe("media upload validation", () => {
  it("allows supported types and rejects unsupported types", () => {
    expect(allowedMediaTypes.get("video/mp4")).toBe("video");
    expect(allowedMediaTypes.get("image/png")).toBe("image");
    expect(allowedMediaTypes.get("audio/mpeg")).toBe("audio");
    expect(allowedMediaTypes.has("application/x-msdownload" as "video/mp4")).toBe(false);
  });
});
