import { Router, type IRouter } from "express";
import { GenerateImageBody, SearchUnsplashQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/generate-image", async (req, res): Promise<void> => {
  const parsed = GenerateImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const stabilityKey = process.env.STABILITY_API_KEY;
  if (!stabilityKey) {
    res.status(500).json({ error: "Stability AI API key not configured" });
    return;
  }

  const response = await fetch("https://api.stability.ai/v2beta/stable-image/generate/core", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stabilityKey}`,
      Accept: "application/json",
    },
    body: (() => {
      const form = new FormData();
      form.append("prompt", parsed.data.prompt);
      form.append("output_format", "webp");
      form.append("aspect_ratio", "16:9");
      return form;
    })(),
  });

  if (!response.ok) {
    const err = await response.text();
    res.status(response.status).json({ error: `Stability AI error: ${err}` });
    return;
  }

  const data = await response.json() as { image?: string; finish_reason?: string };
  if (!data.image) {
    res.status(500).json({ error: "No image returned from Stability AI" });
    return;
  }

  res.json({ url: `data:image/webp;base64,${data.image}`, base64: data.image });
});

router.get("/unsplash/search", async (req, res): Promise<void> => {
  const params = SearchUnsplashQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!unsplashKey) {
    res.status(500).json({ error: "Unsplash API key not configured" });
    return;
  }

  const url = new URL("https://api.unsplash.com/search/photos");
  url.searchParams.set("query", params.data.query);
  url.searchParams.set("page", String(params.data.page ?? 1));
  url.searchParams.set("per_page", String(params.data.per_page ?? 12));

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Client-ID ${unsplashKey}`,
    },
  });

  if (!response.ok) {
    const err = await response.text();
    res.status(response.status).json({ error: `Unsplash error: ${err}` });
    return;
  }

  const data = await response.json() as { total: number; results: unknown[] };
  res.json({ total: data.total, results: data.results });
});

export default router;
