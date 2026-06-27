import { Router, type IRouter } from "express";
import healthRouter from "./health";
import websitesRouter from "./websites";
import aiRouter from "./ai";
import imagesRouter from "./images";

const router: IRouter = Router();

router.use(healthRouter);
router.use(websitesRouter);
router.use(aiRouter);
router.use(imagesRouter);

export default router;
