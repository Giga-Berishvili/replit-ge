import { Router, type IRouter, type Request, type Response } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";

const router: IRouter = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────
function generateContractNumber(): string {
  return `AL-${new Date().getFullYear()}-${Math.floor(Math.random() * 9000) + 1000}`;
}

// ─── System prompt (compact) ────────────────────────────────────────────────
const SYSTEM_PROMPT = `შენ ხარ სამართლებრივი AI, რომელიც ქმნის ოფიციალურ B2B მიწოდების ხელშეკრულებებს საქართველოს სამოქალაქო კოდექსის (მუხ. 317, 327, 346, 350, 353, 405, 477) საფუძველზე.

## ᲞᲐᲡᲣᲮᲘᲡ ᲤᲝᲠᲛᲐᲢᲘ (სავალდებულო — სხვა ტექსტი დაუშვებელია):

<META>
{"extractedParams":{"productName":null,"quantity":null,"unit":null,"pricePerUnit":null,"totalPrice":null,"deliverySchedule":null,"deliveryLocation":null,"paymentTerms":null,"contractDuration":null},"legalWarnings":[]}
</META>
<CONTRACT_HTML>
[HTML კონტრაქტი]
</CONTRACT_HTML>

## HTML სტრუქტურა:
- Google Fonts: Noto Sans Georgian
- wrapper: max-width 780px, margin auto, padding 40px 60px, font-size 11pt, line-height 1.65
- ჰედერი: bold, centered, border-bottom
- მხარეების ცხრილი: 2 სვეტი
- მუხ. 1-9: საგანი, ფასი, მიწოდება, ხარისხი, მხარეთა ვალდ., პასუხ., ვადა, დავა, force majeure
- ხელმოწერის ბლოკი: ორი სვეტი
- ყველა ტექსტი ქართულად`;

// ─── Robust parser ───────────────────────────────────────────────────────────
function parseAiResponse(raw: string) {
  const metaMatch = raw.match(/<META>([\s\S]*?)<\/META>/);
  const htmlMatch = raw.match(/<CONTRACT_HTML>([\s\S]*?)<\/CONTRACT_HTML>/);

  let extractedParams: Record<string, string | null> = {};
  let legalWarnings: string[] = [];
  let contractHtml = "";

  if (metaMatch) {
    try {
      const meta = JSON.parse(metaMatch[1].trim());
      extractedParams = meta.extractedParams ?? {};
      legalWarnings = meta.legalWarnings ?? [];
    } catch { /* ignore */ }
  }

  if (htmlMatch) {
    contractHtml = htmlMatch[1].trim();
  } else {
    const idx = Math.min(
      raw.indexOf("<style>") !== -1 ? raw.indexOf("<style>") : Infinity,
      raw.indexOf("<div") !== -1 ? raw.indexOf("<div") : Infinity,
    );
    if (idx !== Infinity) contractHtml = raw.slice(idx).trim();
  }

  return { extractedParams, legalWarnings, contractHtml };
}

// ─── POST /contracts/ai-generate ────────────────────────────────────────────
router.post("/contracts/ai-generate", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }

  const {
    naturalText, buyerName, sellerName, listingName, city,
    contractDuration, noticePeriod, sellerLiabilityTemplate, buyerLiabilityTemplate,
  } = req.body as Record<string, string>;

  if (!naturalText?.trim()) { res.status(400).json({ error: "naturalText required" }); return; }

  const contractDate = new Date().toLocaleDateString("ka-GE", { year: "numeric", month: "long", day: "numeric" });
  const contractNumber = generateContractNumber();

  const userMsg = `## მხარეები:
მყიდველი: ${buyerName || "მყიდველი"} | გამყიდველი: ${sellerName || "გამყიდველი"}${listingName ? ` | პროდუქტი: ${listingName}` : ""}
თარიღი: ${contractDate} | №${contractNumber} | ქ. ${city || "თბილისი"}

## პირობები:
${naturalText}
${contractDuration ? `ვადა: ${contractDuration}` : ""}
${noticePeriod ? `შეტყობინება: ${noticePeriod}` : ""}
${sellerLiabilityTemplate ? `\nგამყიდვ. პასუხ.:\n${sellerLiabilityTemplate}` : ""}
${buyerLiabilityTemplate ? `\nმყიდვ. პასუხ.:\n${buyerLiabilityTemplate}` : ""}`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 6000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMsg }],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text : "";
    if (!raw) { res.status(500).json({ error: "AI returned empty response" }); return; }

    const parsed = parseAiResponse(raw);
    if (!parsed.contractHtml) {
      console.error("[contract-ai] No HTML found. Preview:", raw.slice(0, 400));
      res.status(500).json({ error: "HTML not found in AI response", raw: raw.slice(0, 600) });
      return;
    }

    res.json({ contractNumber, contractDate, ...parsed });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[contract-ai] Error:", msg);
    res.status(500).json({ error: "AI generation failed", details: msg });
  }
});

// ─── POST /contracts/ai-simplify ────────────────────────────────────────────
router.post("/contracts/ai-simplify", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { contractHtml, extractedParams } = req.body as {
    contractHtml?: string;
    extractedParams?: Record<string, string | null>;
  };

  const paramsSummary = extractedParams
    ? Object.entries(extractedParams)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join(", ")
    : "";

  const content = contractHtml
    ? contractHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 3000)
    : paramsSummary;

  if (!content) { res.status(400).json({ error: "No contract data" }); return; }

  try {
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `ეს ხელშეკრულება სიტყვა-სიტყვით ახსენი ფერმერს გასაგებ, მარტივ ქართულ ენაზე. გამოიყენე ბულეტ-პუნქტები (•). მოკლედ და გარშემო ტექნიკური სამართლებრივი ტერმინების გარეშე. 8-12 პუნქტი. ამ ხელშეკრულების შინაარსი:\n\n${content}`,
      }],
    });

    const text = message.content[0].type === "text" ? message.content[0].text : "";
    res.json({ simplifiedText: text });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: "Simplify failed", details: msg });
  }
});

export default router;
