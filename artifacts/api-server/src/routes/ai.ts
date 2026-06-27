import { Router, type IRouter } from "express";
import Anthropic from "@anthropic-ai/sdk";
import {
  GenerateWebsiteBody,
  EditSectionBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const KNOWN_SECTIONS = [
  "Hero", "About", "Services", "Features", "Testimonials",
  "Pricing", "FAQ", "Contact", "CallToAction", "Footer",
  "Team", "Gallery", "Blog", "Booking",
];

const WEBSITE_SYSTEM_PROMPT = `You are a website JSON generator. Generate a complete website JSON document.
The JSON must strictly follow this structure:
{
  "id": "uuid-string",
  "name": "Website Name",
  "globalSettings": {
    "primaryColor": "#hexcolor",
    "secondaryColor": "#hexcolor",
    "fontHeading": "Font Name",
    "fontBody": "Font Name",
    "borderRadius": "8px",
    "buttonStyle": "rounded"
  },
  "pages": [
    {
      "id": "uuid-string",
      "name": "Page Name",
      "sections": [
        {
          "id": "uuid-string",
          "type": "SectionType",
          "variant": 1,
          "props": { ...section-specific props... }
        }
      ]
    }
  ]
}

RULES:
- Only use these section types: ${KNOWN_SECTIONS.join(", ")}
- Each section must have a unique id (use uuid v4 format strings)
- variant is 1 or 2
- props must contain rich, realistic content relevant to the business
- Hero props: heading, subheading, ctaText, ctaLink, backgroundImage (unsplash URL), backgroundColor
- About props: heading, body, imageUrl
- Services props: heading, items (array of {title, description, icon})
- Features props: heading, subheading, features (array of {title, description})
- Testimonials props: heading, items (array of {quote, author, role, avatar})
- Pricing props: heading, plans (array of {name, price, period, features, ctaText, highlighted})
- FAQ props: heading, items (array of {question, answer})
- Contact props: heading, email, phone, address, showForm
- CallToAction props: heading, subheading, ctaText, ctaLink, backgroundColor
- Footer props: companyName, tagline, links (array of {label, href}), socialLinks (array of {platform, href})
- Team props: heading, members (array of {name, role, bio, imageUrl})
- Gallery props: heading, images (array of {url, caption})
- Blog props: heading, posts (array of {title, excerpt, date, imageUrl})
- Booking props: heading, subheading, calendlyUrl or contactEmail
- Respond ONLY with valid JSON. No markdown, no code fences, no explanation.`;

const SECTION_EDIT_SYSTEM_PROMPT = `You are a website section editor. Given a section JSON and an instruction, modify only the section's props according to the instruction.
RULES:
- Return ONLY the modified section JSON object
- Do NOT change the section's id or type
- You MAY change the variant (1 or 2)
- Only modify what the instruction asks for
- Respond ONLY with valid JSON. No markdown, no code fences, no explanation.`;

router.post("/generate-website", async (req, res): Promise<void> => {
  const parsed = GenerateWebsiteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 8192,
    system: WEBSITE_SYSTEM_PROMPT,
    messages: [
      { role: "user", content: parsed.data.prompt },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    res.status(500).json({ error: "Unexpected response from AI" });
    return;
  }

  let websiteData: unknown;
  try {
    const text = content.text.trim();
    const jsonText = text.startsWith("```") ? text.replace(/^```[a-z]*\n?/, "").replace(/\n?```$/, "") : text;
    websiteData = JSON.parse(jsonText);
  } catch {
    res.status(500).json({ error: "AI returned invalid JSON" });
    return;
  }

  res.json(websiteData);
});

router.post("/edit-section", async (req, res): Promise<void> => {
  const parsed = EditSectionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 8192,
    system: SECTION_EDIT_SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Section JSON:\n${JSON.stringify(parsed.data.section, null, 2)}\n\nInstruction: ${parsed.data.instruction}`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    res.status(500).json({ error: "Unexpected response from AI" });
    return;
  }

  let sectionData: unknown;
  try {
    const text = content.text.trim();
    const jsonText = text.startsWith("```") ? text.replace(/^```[a-z]*\n?/, "").replace(/\n?```$/, "") : text;
    sectionData = JSON.parse(jsonText);
  } catch {
    res.status(500).json({ error: "AI returned invalid JSON" });
    return;
  }

  res.json(sectionData);
});

export default router;
