import { Router } from "express";
import { contentRouter } from "../modules/content/routes.js";
import { dashboardRouter } from "../modules/dashboard/routes.js";
import { providersRouter } from "../modules/providers/routes.js";
import { mediaRouter } from "../modules/media/routes.js";
import { projectsRouter } from "../modules/projects/routes.js";
import { renderRouter } from "../modules/render/routes.js";

export const apiRouter = Router();
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/content", contentRouter);
apiRouter.use("/providers", providersRouter);
apiRouter.use("/media", mediaRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/render", renderRouter);
