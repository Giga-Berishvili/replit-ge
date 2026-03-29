import { Router } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router = Router();

type Period = "weekly" | "monthly";

type ProductSignals = {
  productName: string;
  listingId: string | null;
  // current period (last 7 or 30 days)
  views: number;
  saves: number;
  chats: number;
  contracts: number;
  // previous period (prior 7 or 30 days)
  prevViews: number;
  prevSaves: number;
  prevChats: number;
  prevContracts: number;
};

type SupplyInsight = {
  productName: string;
  listingId: string | null;
  trend: "up" | "stable" | "down";
  trendPercent: number;
  demand: "high" | "medium" | "low";
  action: "grow_more" | "maintain" | "reduce";
  message: string;
  signals: string[];
  weeklyViews: number;
  monthlyViews: number;
  weeklySaves: number;
  monthlyChats: number;
  monthlyContracts: number;
};

type SupplyPlanningData = {
  insights: SupplyInsight[];
  topProduct: string | null;
  hasData: boolean;
  generatedAt: string;
};

function computeTrend(current: number, previous: number): { trend: "up" | "stable" | "down"; pct: number } {
  if (previous === 0 && current === 0) return { trend: "stable", pct: 0 };
  if (previous === 0) return { trend: "up", pct: 100 };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct >= 20) return { trend: "up", pct };
  if (pct <= -20) return { trend: "down", pct };
  return { trend: "stable", pct };
}

function classifyDemand(monthly: ProductSignals): "high" | "medium" | "low" {
  const score =
    (monthly.views >= 20 ? 3 : monthly.views >= 8 ? 2 : monthly.views >= 2 ? 1 : 0) +
    (monthly.saves >= 5 ? 3 : monthly.saves >= 2 ? 2 : monthly.saves >= 1 ? 1 : 0) +
    (monthly.chats >= 3 ? 3 : monthly.chats >= 1 ? 2 : 0) +
    (monthly.contracts >= 2 ? 3 : monthly.contracts >= 1 ? 2 : 0);
  if (score >= 6) return "high";
  if (score >= 2) return "medium";
  return "low";
}

function buildMessage(productName: string, demand: "high" | "medium" | "low", trend: "up" | "stable" | "down", signals: string[]): string {
  if (demand === "high" && trend === "up")
    return `${productName}-ზე მოთხოვნა სწრაფად იზრდება — გაზარდეთ წარმოება.`;
  if (demand === "high" && trend === "stable")
    return `${productName}-ზე მოთხოვნა მაღალია — შეინარჩუნეთ მიმდინარე მოცულობა.`;
  if (demand === "high" && trend === "down")
    return `${productName}-ზე მოთხოვნა ძლიერი, მაგრამ ოდნავ მცირდება — ყურადღებით იყავით.`;
  if (demand === "medium" && trend === "up")
    return `${productName}-ზე მოთხოვნა ნელ-ნელა იზრდება — კარგი შესაძლებლობაა.`;
  if (demand === "medium" && trend === "down")
    return `${productName}-ზე მოთხოვნა ოდნავ მცირდება — გააუმჯობესეთ ფასი ან ხარისხი.`;
  if (demand === "medium")
    return `${productName}-ზე სტაბილური მოთხოვნაა — გააგრძელეთ მიმდინარე გეგმა.`;
  if (demand === "low" && trend === "down")
    return `${productName}-ზე მოთხოვნა დაბალია — განიხილეთ წარმოების შემცირება.`;
  if (demand === "low" && trend === "up")
    return `${productName}-ზე მოთხოვნა იწყება — გააგრძელეთ წარმოება.`;
  return `${productName}-ზე ამჟამად მოთხოვნა შეზღუდულია.`;
}

function buildSignals(s: ProductSignals): string[] {
  const out: string[] = [];
  if (s.views > 0) out.push(`${s.views} ნახვა ბოლო 30 დღეში`);
  if (s.saves > 0) out.push(`${s.saves}-ჯერ შენახული მყიდველების მიერ`);
  if (s.chats > 0) out.push(`${s.chats} შეტყობინება მოსულია`);
  if (s.contracts > 0) out.push(`${s.contracts} დადებული ხელშეკრულება`);
  return out;
}

router.get("/supply-planning", async (req, res) => {
  const user = (req as any).user;
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const userId: string = user.id;

  try {
    // Fetch farmer's listing IDs and product names
    const listingsResult = await db.execute(sql`
      SELECT id, product_name
      FROM listings
      WHERE farmer_id = ${userId}
        AND status IN ('published', 'draft')
    `);
    const listings = (Array.isArray(listingsResult) ? listingsResult : (listingsResult as any).rows ?? []) as { id: string; product_name: string }[];

    if (!listings.length) {
      return res.json({
        insights: [],
        topProduct: null,
        hasData: false,
        generatedAt: new Date().toISOString(),
      } as SupplyPlanningData);
    }

    const listingIds = listings.map(l => l.id);
    const listingMap = new Map(listings.map(l => [l.id, l.product_name]));
    const listingIdList = listingIds.map(id => `'${id}'`).join(", ");

    // Behavior events: views, saves, chats on farmer's listings (last 60 days)
    const eventsResult = await db.execute(sql.raw(`
      SELECT
        listing_id,
        event_type,
        created_at
      FROM user_behavior_events
      WHERE listing_id IN (${listingIdList})
        AND event_type IN ('view_listing', 'save_listing', 'start_chat')
        AND created_at >= NOW() - INTERVAL '60 days'
    `));
    const events = (Array.isArray(eventsResult) ? eventsResult : (eventsResult as any).rows ?? []) as {
      listing_id: string; event_type: string; created_at: string;
    }[];

    // Conversations started on farmer's listings (last 60 days)
    const convsResult = await db.execute(sql.raw(`
      SELECT listing_id, created_at
      FROM conversations
      WHERE listing_id IN (${listingIdList})
        AND created_at >= NOW() - INTERVAL '60 days'
    `));
    const convs = (Array.isArray(convsResult) ? convsResult : (convsResult as any).rows ?? []) as {
      listing_id: string; created_at: string;
    }[];

    // Completed contracts where farmer is seller (last 90 days)
    const contractsResult = await db.execute(sql`
      SELECT product_name, created_at
      FROM contracts
      WHERE seller_id = ${userId}
        AND status = 'both_approved'
        AND created_at >= NOW() - INTERVAL '90 days'
    `);
    const contracts = (Array.isArray(contractsResult) ? contractsResult : (contractsResult as any).rows ?? []) as {
      product_name: string; created_at: string;
    }[];

    const now = Date.now();
    const day = 86400000;

    // Build per-listing signals for both monthly (0-30 vs 30-60 days) windows
    const productMap = new Map<string, { listingId: string; monthly: ProductSignals; weekly: ProductSignals }>();

    function getOrCreate(listingId: string, productName: string) {
      const key = productName.trim().toLowerCase();
      if (!productMap.has(key)) {
        const empty = (): ProductSignals => ({
          productName, listingId, views: 0, saves: 0, chats: 0, contracts: 0,
          prevViews: 0, prevSaves: 0, prevChats: 0, prevContracts: 0,
        });
        productMap.set(key, { listingId, monthly: empty(), weekly: empty() });
      }
      return productMap.get(key)!;
    }

    // Initialize all listings
    for (const l of listings) {
      getOrCreate(l.id, l.product_name || "უცნობი პროდუქტი");
    }

    for (const ev of events) {
      const productName = listingMap.get(ev.listing_id) || "უცნობი";
      const entry = getOrCreate(ev.listing_id, productName);
      const age = now - new Date(ev.created_at).getTime();
      const isCurrentMonth = age < 30 * day;
      const isPrevMonth = age >= 30 * day && age < 60 * day;
      const isCurrentWeek = age < 7 * day;
      const isPrevWeek = age >= 7 * day && age < 14 * day;

      if (ev.event_type === "view_listing") {
        if (isCurrentMonth) entry.monthly.views++;
        if (isPrevMonth) entry.monthly.prevViews++;
        if (isCurrentWeek) entry.weekly.views++;
        if (isPrevWeek) entry.weekly.prevViews++;
      } else if (ev.event_type === "save_listing") {
        if (isCurrentMonth) entry.monthly.saves++;
        if (isPrevMonth) entry.monthly.prevSaves++;
        if (isCurrentWeek) entry.weekly.saves++;
        if (isPrevWeek) entry.weekly.prevSaves++;
      } else if (ev.event_type === "start_chat") {
        if (isCurrentMonth) entry.monthly.chats++;
        if (isPrevMonth) entry.monthly.prevChats++;
        if (isCurrentWeek) entry.weekly.chats++;
        if (isPrevWeek) entry.weekly.prevChats++;
      }
    }

    for (const conv of convs) {
      const productName = listingMap.get(conv.listing_id) || "უცნობი";
      const entry = getOrCreate(conv.listing_id, productName);
      const age = now - new Date(conv.created_at).getTime();
      if (age < 30 * day) { entry.monthly.chats++; }
      else if (age < 60 * day) { entry.monthly.prevChats++; }
      if (age < 7 * day) { entry.weekly.chats++; }
      else if (age < 14 * day) { entry.weekly.prevChats++; }
    }

    for (const c of contracts) {
      const key = (c.product_name || "").trim().toLowerCase();
      const age = now - new Date(c.created_at).getTime();
      // Try to match to existing product entries
      for (const [k, entry] of productMap.entries()) {
        if (k === key || k.startsWith(key) || key.startsWith(k)) {
          if (age < 30 * day) { entry.monthly.contracts++; }
          else if (age < 60 * day) { entry.monthly.prevContracts++; }
          if (age < 7 * day) { entry.weekly.contracts++; }
          else if (age < 14 * day) { entry.weekly.prevContracts++; }
        }
      }
    }

    // Build insights from monthly signals (primary), supplemented by weekly trend
    const insights: SupplyInsight[] = [];

    for (const [, entry] of productMap) {
      const m = entry.monthly;
      const w = entry.weekly;

      // Monthly composite signal for demand classification
      const demand = classifyDemand(m);

      // Use combined score for trend: views + saves*2 + chats*3 + contracts*4
      const currentScore = m.views + m.saves * 2 + m.chats * 3 + m.contracts * 4;
      const prevScore = m.prevViews + m.prevSaves * 2 + m.prevChats * 3 + m.prevContracts * 4;
      const { trend, pct: trendPercent } = computeTrend(currentScore, prevScore);

      const action: "grow_more" | "maintain" | "reduce" =
        (demand === "high" && trend === "up") || (demand === "medium" && trend === "up") ? "grow_more"
        : (demand === "low" && trend === "down") ? "reduce"
        : "maintain";

      const signals = buildSignals(m);
      const message = buildMessage(m.productName, demand, trend, signals);

      insights.push({
        productName: m.productName,
        listingId: entry.listingId,
        trend,
        trendPercent,
        demand,
        action,
        message,
        signals,
        weeklyViews: w.views,
        monthlyViews: m.views,
        weeklySaves: w.saves,
        monthlyChats: m.chats,
        monthlyContracts: m.contracts,
      });
    }

    // Sort: high-demand first, then up-trending, then alphabetical
    insights.sort((a, b) => {
      const demandOrder = { high: 0, medium: 1, low: 2 };
      const trendOrder = { up: 0, stable: 1, down: 2 };
      const dd = demandOrder[a.demand] - demandOrder[b.demand];
      if (dd !== 0) return dd;
      const dt = trendOrder[a.trend] - trendOrder[b.trend];
      if (dt !== 0) return dt;
      return a.productName.localeCompare(b.productName);
    });

    const topProduct = insights.find(i => i.demand === "high")?.productName
      ?? insights.find(i => i.trend === "up")?.productName
      ?? null;

    const hasData = insights.some(i => i.monthlyViews + i.monthlyChats + i.monthlyContracts > 0);

    return res.json({
      insights,
      topProduct,
      hasData,
      generatedAt: new Date().toISOString(),
    } as SupplyPlanningData);
  } catch (err) {
    console.error("supply-planning error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
