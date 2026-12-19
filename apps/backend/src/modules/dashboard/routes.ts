import { Router } from "express";
import { listRecords } from "../../services/storage.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", async (_req, res, next) => {
  try {
    const records = await listRecords();
    res.json({
      totals: {
        generated: records.length,
        drafts: records.filter((item) => item.status === "draft").length,
        awaitingReview: records.filter((item) => item.status === "awaiting_review").length,
        approved: records.filter((item) => item.status === "approved").length,
        published: 0
      },
      recentProjects: records.slice(0, 8)
    });
  } catch (error) { next(error); }
});
