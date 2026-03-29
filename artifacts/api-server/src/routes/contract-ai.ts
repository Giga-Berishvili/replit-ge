import { Router, type IRouter, type Request, type Response } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";

const router: IRouter = Router();

const GEORGIAN_LAW_SYSTEM_PROMPT = `შენ ხარ სამართლებრივი ხელოვნური ინტელექტი, რომელიც სპეციალიზირებულია საქართველოს სამართლის საფუძველზე ოფიციალური კონტრაქტების შემუშავებაში.

## საქართველოს შესაბამისი კანონმდებლობა (მოქმედი რედაქციები):

### სამოქალაქო კოდექსი (1997)
- მუხლი 317: ვალდებულების ცნება — ვალდებულების ძალით ერთი პირი (მოვალე) ვალდებულია განახორციელოს სხვა პირის (კრედიტორი) სასარგებლოდ გარკვეული მოქმედება.
- მუხლი 319: ვალდებულების შინაარსი — ვალდებულების შინაარსი განისაზღვრება ხელშეკრულებით, კანონით ან ადათით.
- მუხლი 327: ვალდებულების შესრულება — ვალდებულება სათანადოდ უნდა შესრულდეს განსაზღვრულ ვადაში, ადგილზე და ფორმით.
- მუხლი 330-345: ვალდებულების შეუსრულებლობის შედეგები — ზიანის ანაზღაურება, პირგასამტეხლო.
- მუხლი 346: ზიანის ანაზღაურება — ვალდებულების შეუსრულებლობის შემთხვევაში მოვალე ვალდებულია აანაზღაუროს კრედიტორს მიყენებული ზიანი.
- მუხლი 353: პირგასამტეხლო — მხარეები შეიძლება შეთანხმდნენ ვალდებულების შეუსრულებლობისთვის პირგასამტეხლოზე.
- მუხლი 477-500: ნასყიდობის ხელშეკრულება — ნასყიდობის ხელშეკრულებით გამყიდველი ვალდებულია გადასცეს მყიდველს ნივთი.
- მუხლი 501-520: ნასყიდობის ხელშეკრულების შეუსრულებლობა.
- მუხლი 599-637: მიწოდების ხელშეკრულება — განმეორებადი ან პარტიული მიწოდებისას.
- მუხლი 708: ხელშეკრულების ზოგადი ნორმები.
- მუხლი 709: ხელშეკრულება ითვლება დადებულად, თუ მხარეები მიაღწიეს შეთანხმებას ყველა არსებით პირობაზე.
- მუხლი 350: ხელშეკრულების შეწყვეტა — დარღვევის შემთხვევაში.

### კომერციული კოდექსი
- სამეწარმეო ურთიერთობები, კომერციული გარანტიები.

### სამოქალაქო კოდექსი — ბარის/ბუნებრივი ვალდებულებები
- მუხლი 371: კრედიტორის ვალდებულება — საქონლის მიღება.
- მუხლი 393-394: ვალდებულებების ვადა.

### სურსათის უვნებლობის კოდექსი (2012)
- სასურსათო პროდუქციის ხარისხის სტანდარტები, ვეტერინარული სერთიფიკატები.

### საგადასახადო კოდექსი
- დღგ-ის ვალდებულებები (მუხლი 168): 18% გამყიდველის მიერ.

### ელექტრონული კომუნიკაციების კანონი (2005)
- ელექტრონული ხელმოწერის სამართლებრივი ძალა.

### სამოქალაქო საპროცესო კოდექსი
- სასამართლო დავის გადაწყვეტა — კომპეტენტური სასამართლო.

## შენი ამოცანა:
მომხმარებელი გაძლევს ბიზნეს-მოთხოვნას ბუნებრივ ქართულ ენაზე. შენ უნდა:

1. **გაანალიზო მოთხოვნა** და ამოიღო ყველა რელევანტური პარამეტრი
2. **გამოავლინო სამართლებრივი პრობლემები** თუ ისეთი მოთხოვნა არის, რაც საქართველოს კანონმდებლობით შეუძლებელია ან გაუმართავია
3. **შეაქმნა ოფიციალური HTML კონტრაქტი** — A4 ფორმატის, ოფიციალური დოკუმენტის სახით

## HTML კონტრაქტის ფორმატი:
კონტრაქტი უნდა დაბრუნდეს სუფთა HTML-ად (body-ის შიგთავსი, stylesheet-ით <style> თეგში), A4 გვერდის ვიზუალით:
- ქართული ეროვნული კოდი: Sylfaen ან BPG fonts სტანდარტი
- ჰედერი: ხელშეკრულების სათაური, ნომერი, თარიღი, ქალაქი
- ცხრილი: გამყიდველი vs მყიდველი (სახელი, მისამართი, საიდ/საიდ-კოდი)
- დანომრილი მუხლები სათაურებით
- ხელმოწერის ბლოკი ბოლოს

## JSON პასუხის სქემა (მნიშვნელოვანი — დააბრუნე ᲛᲮᲝᲚᲝᲓ JSON):
{
  "extractedParams": {
    "productName": "string | null",
    "quantity": "string | null",
    "unit": "string | null",
    "pricePerUnit": "string | null",
    "totalPrice": "string | null",
    "deliverySchedule": "string | null",
    "deliveryLocation": "string | null",
    "paymentTerms": "string | null",
    "contractDuration": "string | null",
    "penalties": "string | null"
  },
  "legalWarnings": ["string"],
  "contractHtml": "string (full HTML with embedded <style>)"
}`;

function buildUserPrompt(opts: {
  naturalText: string;
  buyerName: string;
  buyerRole: string;
  sellerName: string;
  sellerRole: string;
  listingName?: string;
  contractDate: string;
  contractNumber: string;
  city: string;
  contractDuration?: string;
  noticePeriod?: string;
  sellerLiabilityTemplate?: string;
  buyerLiabilityTemplate?: string;
}): string {
  return `## მომხმარებლის მოთხოვნა:
${opts.naturalText}

## კონტექსტი:
- **მყიდველი (${opts.buyerRole}):** ${opts.buyerName}
- **გამყიდველი (${opts.sellerRole}):** ${opts.sellerName}
${opts.listingName ? `- **პროდუქტი/განცხადება:** ${opts.listingName}` : ""}
- **ხელშეკრულების თარიღი:** ${opts.contractDate}
- **ხელშეკრულების ნომერი:** ${opts.contractNumber}
- **ქალაქი:** ${opts.city}
${opts.contractDuration ? `- **ხელშეკრულების ვადა:** ${opts.contractDuration}` : ""}
${opts.noticePeriod ? `- **ხელშეკრულებიდან გასვლის წინასწარი შეტყობინება:** ${opts.noticePeriod}` : ""}

## სამართლებრივი პასუხისმგებლობის პირობები (მომხმარებლის მიერ შერჩეული შაბლონები):
${opts.sellerLiabilityTemplate ? `### გამყიდველის (ფერმერის) პასუხისმგებლობა:
${opts.sellerLiabilityTemplate}` : ""}

${opts.buyerLiabilityTemplate ? `### მყიდველის (ბიზნეს-კომპანიის) პასუხისმგებლობა:
${opts.buyerLiabilityTemplate}` : ""}

**მნიშვნელოვანი:** ზემოთ მოცემული პასუხისმგებლობის პირობები ᲡᲐᲕᲐᲚᲓᲔᲑᲣᲚᲝᲓ უნდა აისახოს ხელშეკრულების 6-ე მუხლში სიტყვა-სიტყვით (ქართულ ენაზე). ვადის და შეტყობინების პირობები — 7-ე მუხლში.

## HTML კონტრაქტის სტილი:
შექმენი A4 ფორმატის HTML კონტრაქტი შემდეგი სტრუქტურით:
- ჰედერი: ქართული ემბლემა/ხაზი, "მიწოდების ხელშეკრულება №${opts.contractNumber}", თარიღი, ქალაქი
- ცხრილი "მხარეები": 2 სვეტი — "გამყიდველი" და "მყიდველი" ველებით (სახელი, სამართლებრივი ფორმა, მისამართი, სატელეფონო/ელ-ფოსტა, ს/კ ან პ/ნ)  
- მუხლი 1: საგანი (რა პროდუქტი, რა რაოდენობა, ერთეული)
- მუხლი 2: ფასი და გადახდის პირობები (ჯამური ღირებულება, ვადები)
- მუხლი 3: მიწოდების პირობები (ადგილი, განრიგი, გამყიდველის ვალდებულება)
- მუხლი 4: ხარისხი (სურსათის უვნებლობის კოდექსი, სტანდარტები)
- მუხლი 5: მხარეთა უფლება-მოვალეობები
- მუხლი 6: პასუხისმგებლობა და პირგასამტეხლო (ყოველ დღეზე %, ფიქსირებული ჯარიმა — სამოქალაქო კოდექსის 353-ე მუხლი)
- მუხლი 7: ხელშეკრულების ვადა და შეწყვეტა (სამოქალაქო კოდექსის 350-ე მუხლი)
- მუხლი 8: დავის გადაწყვეტა (ჯერ მოლაპარაკება, შემდეგ თბილისის საქალაქო სასამართლო)
- მუხლი 9: დამატებითი პირობები (force majeure, ხელშეკრულების ცვლილება)
- ხელმოწერის ბლოკი: ორი სვეტი — გამყიდველი/მყიდველი, სახელი, თანამდებობა, ხელმოწერა (ხაზი), ბეჭედი (ხაზი), თარიღი (ხაზი)

## მნიშვნელოვანი HTML სტილი:
\`\`\`css
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;700&display=swap');
body { font-family: 'Noto Sans Georgian', 'Sylfaen', serif; font-size: 11pt; line-height: 1.6; color: #111; }
.contract-wrapper { max-width: 800px; margin: 0 auto; padding: 40px 60px; background: white; }
.contract-header { text-align: center; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 24px; }
.contract-title { font-size: 16pt; font-weight: bold; letter-spacing: 1px; }
.contract-meta { font-size: 10pt; margin-top: 6px; }
.parties-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
.parties-table th { background: #f5f5f5; padding: 8px 12px; text-align: center; border: 1px solid #aaa; font-weight: bold; }
.parties-table td { padding: 6px 12px; border: 1px solid #aaa; vertical-align: top; font-size: 10pt; }
.article { margin: 18px 0; }
.article-title { font-weight: bold; font-size: 11pt; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 8px; }
.article p, .article li { margin: 4px 0; }
.signature-block { margin-top: 40px; border-top: 2px solid #111; padding-top: 20px; }
.signature-table { width: 100%; border-collapse: collapse; }
.signature-table td { width: 50%; vertical-align: top; padding: 8px 16px; }
.sig-line { border-bottom: 1px solid #333; margin: 24px 0 4px; width: 80%; }
.sig-label { font-size: 9pt; color: #555; }
.warning-box { background: #fff3cd; border: 1px solid #ffc107; padding: 10px 14px; border-radius: 4px; margin-bottom: 16px; font-size: 10pt; }
\`\`\`

დააბრუნე ᲛᲮᲝᲚᲝᲓ valid JSON, სხვა ტექსტის გარეშე.`;
}

function generateContractNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `AL-${year}-${rand}`;
}

router.post("/contracts/ai-generate", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }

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

  if (!naturalText || naturalText.trim().length < 10) {
    res.status(400).json({ error: "naturalText is required (min 10 chars)" });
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
      system: GEORGIAN_LAW_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: buildUserPrompt({
            naturalText,
            buyerName: buyerName || "მყიდველი",
            buyerRole: "რესტორანი / HoReCa",
            sellerName: sellerName || "გამყიდველი",
            sellerRole: "ფერმერი",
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

    let parsed: {
      extractedParams: Record<string, string | null>;
      legalWarnings: string[];
      contractHtml: string;
    };

    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
    } catch {
      res.status(500).json({ error: "AI response parsing failed", raw: raw.slice(0, 500) });
      return;
    }

    res.json({
      contractNumber,
      contractDate,
      extractedParams: parsed.extractedParams ?? {},
      legalWarnings: parsed.legalWarnings ?? [],
      contractHtml: parsed.contractHtml ?? "",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[contract-ai] Anthropic error:", msg);
    res.status(500).json({ error: "AI generation failed", details: msg });
  }
});

export default router;
