import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, websitesTable } from "@workspace/db";
import {
  ListWebsitesResponse,
  CreateWebsiteBody,
  CreateWebsiteResponse,
  GetWebsiteParams,
  GetWebsiteResponse,
  SaveWebsiteParams,
  SaveWebsiteBody,
  SaveWebsiteResponse,
  RemoveWebsiteParams,
} from "@workspace/api-zod";
import { randomUUID } from "crypto";

const router: IRouter = Router();

router.get("/websites", async (req, res): Promise<void> => {
  const userId = typeof req.query.token === "string" ? req.query.token : undefined;
  const rows = await db
    .select()
    .from(websitesTable)
    .where(userId ? eq(websitesTable.userId, userId) : undefined)
    .orderBy(websitesTable.updatedAt);
  res.json(ListWebsitesResponse.parse(rows.map(r => ({
    ...r,
    data: r.data as object,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }))));
});

router.post("/websites", async (req, res): Promise<void> => {
  const parsed = CreateWebsiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const id = randomUUID();
  const now = new Date();
  const [row] = await db.insert(websitesTable).values({
    id,
    name: parsed.data.name,
    userId: parsed.data.userId ?? null,
    data: parsed.data.data as object,
    createdAt: now,
    updatedAt: now,
  }).returning();
  res.status(201).json(CreateWebsiteResponse.parse({
    ...row,
    data: row.data as object,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
});

router.get("/websites/:id", async (req, res): Promise<void> => {
  const params = GetWebsiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db.select().from(websitesTable).where(eq(websitesTable.id, params.data.id));
  if (!row) {
    res.status(404).json({ error: "Website not found" });
    return;
  }
  res.json(GetWebsiteResponse.parse({
    ...row,
    data: row.data as object,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
});

router.put("/websites/:id", async (req, res): Promise<void> => {
  const params = SaveWebsiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = SaveWebsiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name != null) updateData.name = parsed.data.name;
  if (parsed.data.data != null) updateData.data = parsed.data.data as object;
  const [row] = await db
    .update(websitesTable)
    .set(updateData)
    .where(eq(websitesTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Website not found" });
    return;
  }
  res.json(SaveWebsiteResponse.parse({
    ...row,
    data: row.data as object,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
});

router.delete("/websites/:id", async (req, res): Promise<void> => {
  const params = RemoveWebsiteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(websitesTable).where(eq(websitesTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
