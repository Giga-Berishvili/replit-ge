import { Router, type IRouter, type Request, type Response } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";

const router: IRouter = Router();

// ─── System Prompt ──────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `შენ ხარ სამართლებრივი ხელოვნური ინტელექტი, რომელიც სპეციალიზირებულია საქართველოს სამართლის საფუძველზე ოფიციალური კონტრაქტების შემუშავებაში.

## საქართველოს შესაბამისი კანონმდებლობა:
- სამოქალაქო კოდექსი: მუხ. 317, 319, 327, 330-345, 346, 350, 353, 477-500, 599-637, 708-709
- სურსათის უვნებლობის კოდექსი (2012): სასურსათო ხარისხის სტანდარტები
- საგადასახადო კოდექსი: დღგ-ის ვალდებულებები (მუხ. 168): 18%
- სამოქალაქო საპროცესო კოდექსი: სასამართლო დავის გადაწყვეტა

## პასუხის ფორმატი (ᲡᲐᲕᲐᲚᲓᲔᲑᲣᲚᲝ):

პასუხი ᲛᲮᲝᲚᲝᲓ ამ სტრუქტურით — სხვა ტექსტი აკრძალულია:

<META>
{
  "extractedParams": {
    "productName": "string or null",
    "quantity": "string or null",
    "unit": "string or null",
    "pricePerUnit": "string or null",
    "totalPrice": "string or null",
    "deliverySchedule": "string or null",
    "deliveryLocation": "string or null",
    "paymentTerms": "string or null",
    "contractDuration": "string or null",
    "penalties": "string or null"
  },
  "legalWarnings": []
}
</META>
<CONTRACT_HTML>
...სრული HTML კონტრაქტი აქ...
</CONTRACT_HTML>`;

// ─── Prompt Builder ─────────────────────────────────────────────────────────
function buildUserPrompt(opts: {
  naturalText: string;
  buyerName: string;
  sellerName: string;
  listingName?: string;
  contractDate: string;
  contractNumber: string;
  city: string;
  contractDuration?: string;
  noticePeriod?: string;
  sellerLiabilityTemplate?: string;
  buyerLiabilityTemplate?: string;
}): string {
  return `## მოთხოვნა:
${opts.naturalText}

## მხარეები:
- მყიდველი (რესტორანი/HoReCa): ${opts.buyerName}
- გამყიდველი (ფერმერი): ${opts.sellerName}
${opts.listingName ? `- პროდუქტი: ${opts.listingName}` : ""}
- ხელშეკრ. თარიღი: ${opts.contractDate}
- ხელშეკრ. ნომერი: ${opts.contractNumber}
- ქალაქი: ${opts.city}
${opts.contractDuration ? `- ვადა: ${opts.contractDuration}` : ""}
${opts.noticePeriod ? `- შეტყობინების ვადა: ${opts.noticePeriod}` : ""}

## პასუხისმგებლობის შაბლონები:
${opts.sellerLiabilityTemplate ? `გამყიდველი: ${opts.sellerLiabilityTemplate}` : ""}
${opts.buyerLiabilityTemplate ? `მყიდველი: ${opts.buyerLiabilityTemplate}` : ""}

## HTML კონტრაქტის მოთხოვნები:
შექმენი სრული A4 HTML კონტრაქტი:

<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;700&display=swap');
body { font-family: 'Noto Sans Georgian', 'Sylfaen', serif; font-size: 11pt; line-height: 1.6; color: #111; margin: 0; }
.contract-wrapper { max-width: 800px; margin: 0 auto; padding: 40px 60px; background: white; }
.contract-header { text-align: center; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 24px; }
.contract-title { font-size: 16pt; font-weight: bold; letter-spacing: 1px; }
.contract-meta { font-size: 10pt; margin-top: 6px; }
.parties-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
.parties-table th { background: #f5f5f5; padding: 8px 12px; text-align: center; border: 1px solid #aaa; font-weight: bold; }
.parties-table td { padding: 6px 12px; border: 1px solid #aaa; vertical-align: top; font-size: 10pt; }
.article { margin: 18px 0; }
.article-title { font-weight: bold; font-size: 11pt; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 8px; }
.signature-block { margin-top: 40px; border-top: 2px solid #111; padding-top: 20px; }
.signature-table { width: 100%; border-collapse: collapse; }
.signature-table td { width: 50%; vertical-align: top; padding: 8px 16px; }
.sig-line { border-bottom: 1px solid #333; margin: 24px 0 4px; width: 80%; }
.sig-label { font-size: 9pt; color: #555; }
</style>

სტრუქტურა:
- ჰედერი: "მიწოდების ხელშეკრულება №${opts.contractNumber}", თარიღი, ქალაქი
- ცხრილი "მხარეები": გამყიდველი vs მყიდველი
- მუხ. 1: საგანი (პროდუქტი, რაოდენობა, ხარისხი)
- მუხ. 2: ფასი და გადახდა
- მუხ. 3: მიწოდება
- მუხ. 4: ხარისხი (სურსათის კოდექსი)
- მუხ. 5: მხარეთა უფლება-მოვალეობები
- მუხ. 6: პასუხისმგებლობა (სამოქ. კოდ. 353-ე მუხ.)
- მუხ. 7: ვადა და შეწყვეტა (350-ე მუხ.)
- მუხ. 8: დავის გადაწყვეტა (თბილისის სასამართლო)
- მუხ. 9: force majeure, ცვლილებები
- ხელმოწერის ბლოკი`;
}

function generateContractNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `AL-${year}-${rand}`;
}

// ─── Robust Parser ──────────────────────────────────────────────────────────
function parseAiResponse(raw: string): {
  extractedParams: Record<string, string | null>;
  legalWarnings: string[];
  contractHtml: string;
} {
  // Extract META section (small JSON, no HTML)
  const metaMatch = raw.match(/<META>([\s\S]*?)<\/META>/);
  // Extract CONTRACT_HTML section
  const htmlMatch = raw.match(/<CONTRACT_HTML>([\s\S]*?)<\/CONTRACT_HTML>/);

  let extractedParams: Record<string, string | null> = {};
  let legalWarnings: string[] = [];
  let contractHtml = "";

  // Parse the META JSON
  if (metaMatch) {
    try {
      const meta = JSON.parse(metaMatch[1].trim());
      extractedParams = meta.extractedParams ?? {};
      legalWarnings = meta.legalWarnings ?? [];
    } catch {
      // Meta parse failed — try to extract warnings separately
      const warningsMatch = metaMatch[1].match(/"legalWarnings"\s*:\s*\[([\s\S]*?)\]/);
      if (warningsMatch) {
        try {
          legalWarnings = JSON.parse(`[${warningsMatch[1]}]`);
        } catch { /* ignore */ }
      }
    }
  } else {
    // Fallback: try raw JSON extraction (old behavior)
    try {
      const jsonMatch = raw.match(/\{[\s\S]*?"legalWarnings"[\s\S]*?\}/);
      if (jsonMatch) {
        const meta = JSON.parse(jsonMatch[0]);
        extractedParams = meta.extractedParams ?? {};
        legalWarnings = meta.legalWarnings ?? [];
      }
    } catch { /* ignore */ }
  }

  // Extract HTML
  if (htmlMatch) {
    contractHtml = htmlMatch[1].trim();
  } else {
    // Fallback: look for <style> tag as start of HTML
    const styleIdx = raw.indexOf("<style>");
    const divIdx = raw.indexOf("<div");
    const startIdx = styleIdx !== -1 ? styleIdx : divIdx;
    if (startIdx !== -1) {
      contractHtml = raw.slice(startIdx).trim();
      // Clean trailing </CONTRACT_HTML> if partially matched
      contractHtml = contractHtml.replace(/<\/CONTRACT_HTML>[\s\S]*$/, "").trim();
    }
  }

  return { extractedParams, legalWarnings, contractHtml };
}

// ─── Route ──────────────────────────────────────────────────────────────────
router.post("/contracts/ai-generate", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const {
    naturalText, buyerName, sellerName, listingName, city,
    contractDuration, noticePeriod, sellerLiabilityTemplate, buyerLiabilityTemplate,
  } = req.body as {
    naturalText: string;
    buyerName?: string;
    sellerName?: string;
    listingName?: string;
    city?: string;
    contractDuration?: string;
    noticePeriod?: string;
    sellerLiabilityTemplate?: string;
    buyerLiabilityTemplate?: string;
  };

  if (!naturalText || naturalText.trim().length < 5) {
    res.status(400).json({ error: "naturalText is required" });
    return;
  }

  const contractDate = new Date().toLocaleDateString("ka-GE", {
    year: "numeric", month: "long", day: "numeric",
  });
  const contractNumber = generateContractNumber();

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: buildUserPrompt({
            naturalText,
            buyerName: buyerName || "მყიდველი",
            sellerName: sellerName || "გამყიდველი",
            listingName,
            contractDate,
            contractNumber,
            city: city || "თბილისი",
            contractDuration,
            noticePeriod,
            sellerLiabilityTemplate,
            buyerLiabilityTemplate,
          }),
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text : "";

    if (!raw) {
      res.status(500).json({ error: "AI returned empty response" });
      return;
    }

    const parsed = parseAiResponse(raw);

    if (!parsed.contractHtml) {
      console.error("[contract-ai] No HTML extracted. Raw preview:", raw.slice(0, 600));
      res.status(500).json({
        error: "AI response parsing failed — HTML not found",
        raw: raw.slice(0, 800),
      });
      return;
    }

    res.json({
      contractNumber,
      contractDate,
      extractedParams: parsed.extractedParams,
      legalWarnings: parsed.legalWarnings,
      contractHtml: parsed.contractHtml,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[contract-ai] Error:", msg);
    res.status(500).json({ error: "AI generation failed", details: msg });
  }
});

export default router;
