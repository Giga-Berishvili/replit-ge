import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import {
  regionsTable, municipalitiesTable,
  productCategoriesTable, productsTable,
  usersTable, farmerProfilesTable, restaurantProfilesTable,
  verificationRecordsTable, listingsTable, listingImagesTable,
  priceReferencesTable,
} from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

async function seed() {
  console.log("🌱 Seeding AgroLink Georgia database...");

  // ── Regions ──────────────────────────────────────────────────────────
  const regions = [
    { id: "r-kakheti", name: "Kakheti", nameKa: "კახეთი", sortOrder: 1 },
    { id: "r-kartli", name: "Kartli", nameKa: "ქართლი", sortOrder: 2 },
    { id: "r-adjara", name: "Adjara", nameKa: "აჭარა", sortOrder: 3 },
    { id: "r-imereti", name: "Imereti", nameKa: "იმერეთი", sortOrder: 4 },
    { id: "r-samegrelo", name: "Samegrelo", nameKa: "სამეგრელო", sortOrder: 5 },
    { id: "r-guria", name: "Guria", nameKa: "გურია", sortOrder: 6 },
    { id: "r-racha", name: "Racha-Lechkhumi", nameKa: "რაჭა-ლეჩხუმი", sortOrder: 7 },
    { id: "r-mtskheta", name: "Mtskheta-Mtianeti", nameKa: "მცხეთა-მთიანეთი", sortOrder: 8 },
    { id: "r-kvemo-kartli", name: "Kvemo Kartli", nameKa: "ქვემო ქართლი", sortOrder: 9 },
    { id: "r-shida-kartli", name: "Shida Kartli", nameKa: "შიდა ქართლი", sortOrder: 10 },
    { id: "r-samtskhe", name: "Samtskhe-Javakheti", nameKa: "სამცხე-ჯავახეთი", sortOrder: 11 },
    { id: "r-tbilisi", name: "Tbilisi", nameKa: "თბილისი", sortOrder: 12 },
  ];

  for (const r of regions) {
    await db.insert(regionsTable).values(r).onConflictDoNothing();
  }
  console.log(`  ✓ ${regions.length} regions`);

  // ── Municipalities ────────────────────────────────────────────────────
  const municipalities = [
    { id: "m-telavi", regionId: "r-kakheti", name: "Telavi", nameKa: "თელავი", sortOrder: 1 },
    { id: "m-signagi", regionId: "r-kakheti", name: "Signagi", nameKa: "სიღნაღი", sortOrder: 2 },
    { id: "m-akhmeta", regionId: "r-kakheti", name: "Akhmeta", nameKa: "ახმეტა", sortOrder: 3 },
    { id: "m-gori", regionId: "r-shida-kartli", name: "Gori", nameKa: "გორი", sortOrder: 1 },
    { id: "m-batumi", regionId: "r-adjara", name: "Batumi", nameKa: "ბათუმი", sortOrder: 1 },
    { id: "m-kutaisi", regionId: "r-imereti", name: "Kutaisi", nameKa: "ქუთაისი", sortOrder: 1 },
    { id: "m-poti", regionId: "r-samegrelo", name: "Poti", nameKa: "ფოთი", sortOrder: 1 },
    { id: "m-zugdidi", regionId: "r-samegrelo", name: "Zugdidi", nameKa: "ზუგდიდი", sortOrder: 2 },
    { id: "m-tbilisi", regionId: "r-tbilisi", name: "Tbilisi", nameKa: "თბილისი", sortOrder: 1 },
    { id: "m-mtskheta", regionId: "r-mtskheta", name: "Mtskheta", nameKa: "მცხეთა", sortOrder: 1 },
    { id: "m-borjomi", regionId: "r-samtskhe", name: "Borjomi", nameKa: "ბორჯომი", sortOrder: 1 },
    { id: "m-rustavi", regionId: "r-kvemo-kartli", name: "Rustavi", nameKa: "რუსთავი", sortOrder: 1 },
  ];

  for (const m of municipalities) {
    await db.insert(municipalitiesTable).values(m).onConflictDoNothing();
  }
  console.log(`  ✓ ${municipalities.length} municipalities`);

  // ── Product Categories ────────────────────────────────────────────────
  const categories = [
    { id: "c-vegetables", name: "Vegetables", nameKa: "ბოსტნეული", icon: "🥦", sortOrder: 1 },
    { id: "c-fruits", name: "Fruits", nameKa: "ხილი", icon: "🍎", sortOrder: 2 },
    { id: "c-grains", name: "Grains & Legumes", nameKa: "მარცვლეული", icon: "🌾", sortOrder: 3 },
    { id: "c-dairy", name: "Dairy & Eggs", nameKa: "რძის პროდუქტები", icon: "🥛", sortOrder: 4 },
    { id: "c-meat", name: "Meat & Poultry", nameKa: "ხორცი", icon: "🥩", sortOrder: 5 },
    { id: "c-fish", name: "Fish & Seafood", nameKa: "თევზი", icon: "🐟", sortOrder: 6 },
    { id: "c-herbs", name: "Herbs & Spices", nameKa: "სანელებლები", icon: "🌿", sortOrder: 7 },
    { id: "c-nuts", name: "Nuts & Dried Fruits", nameKa: "თხილი და გამხმარი ხილი", icon: "🌰", sortOrder: 8 },
    { id: "c-honey", name: "Honey & Bee Products", nameKa: "თაფლი", icon: "🍯", sortOrder: 9 },
    { id: "c-wine", name: "Wine & Spirits", nameKa: "ღვინო", icon: "🍷", sortOrder: 10 },
    { id: "c-pickles", name: "Pickles & Preserves", nameKa: "მარინადი", icon: "🫙", sortOrder: 11 },
    { id: "c-other", name: "Other", nameKa: "სხვა", icon: "📦", sortOrder: 12 },
  ];

  for (const c of categories) {
    await db.insert(productCategoriesTable).values(c).onConflictDoNothing();
  }
  console.log(`  ✓ ${categories.length} categories`);

  // ── Products ──────────────────────────────────────────────────────────
  const products = [
    { id: "p-tomato", categoryId: "c-vegetables", name: "Tomato", nameKa: "პომიდორი", sortOrder: 1 },
    { id: "p-cucumber", categoryId: "c-vegetables", name: "Cucumber", nameKa: "კიტრი", sortOrder: 2 },
    { id: "p-pepper", categoryId: "c-vegetables", name: "Bell Pepper", nameKa: "წიწაკა", sortOrder: 3 },
    { id: "p-eggplant", categoryId: "c-vegetables", name: "Eggplant", nameKa: "ბადრიჯანი", sortOrder: 4 },
    { id: "p-carrot", categoryId: "c-vegetables", name: "Carrot", nameKa: "სტაფილო", sortOrder: 5 },
    { id: "p-onion", categoryId: "c-vegetables", name: "Onion", nameKa: "ხახვი", sortOrder: 6 },
    { id: "p-garlic", categoryId: "c-vegetables", name: "Garlic", nameKa: "ნიორი", sortOrder: 7 },
    { id: "p-potato", categoryId: "c-vegetables", name: "Potato", nameKa: "კარტოფილი", sortOrder: 8 },
    { id: "p-grape", categoryId: "c-fruits", name: "Grape", nameKa: "ყურძენი", sortOrder: 1 },
    { id: "p-apple", categoryId: "c-fruits", name: "Apple", nameKa: "ვაშლი", sortOrder: 2 },
    { id: "p-peach", categoryId: "c-fruits", name: "Peach", nameKa: "ატამი", sortOrder: 3 },
    { id: "p-plum", categoryId: "c-fruits", name: "Plum", nameKa: "ქლიავი", sortOrder: 4 },
    { id: "p-wheat", categoryId: "c-grains", name: "Wheat", nameKa: "ხორბალი", sortOrder: 1 },
    { id: "p-corn", categoryId: "c-grains", name: "Corn", nameKa: "სიმინდი", sortOrder: 2 },
    { id: "p-bean", categoryId: "c-grains", name: "Bean", nameKa: "მარცვლეული", sortOrder: 3 },
    { id: "p-milk", categoryId: "c-dairy", name: "Raw Milk", nameKa: "ახალი რძე", sortOrder: 1 },
    { id: "p-cheese", categoryId: "c-dairy", name: "Cheese", nameKa: "ყველი", sortOrder: 2 },
    { id: "p-egg", categoryId: "c-dairy", name: "Eggs", nameKa: "კვერცხი", sortOrder: 3 },
    { id: "p-beef", categoryId: "c-meat", name: "Beef", nameKa: "საქონლის ხორცი", sortOrder: 1 },
    { id: "p-pork", categoryId: "c-meat", name: "Pork", nameKa: "ღორის ხორცი", sortOrder: 2 },
    { id: "p-chicken", categoryId: "c-meat", name: "Chicken", nameKa: "ქათამი", sortOrder: 3 },
    { id: "p-lamb", categoryId: "c-meat", name: "Lamb", nameKa: "ბატკნის ხორცი", sortOrder: 4 },
    { id: "p-walnut", categoryId: "c-nuts", name: "Walnut", nameKa: "კაკალი", sortOrder: 1 },
    { id: "p-hazelnut", categoryId: "c-nuts", name: "Hazelnut", nameKa: "თხილი", sortOrder: 2 },
    { id: "p-honey", categoryId: "c-honey", name: "Honey", nameKa: "თაფლი", sortOrder: 1 },
    { id: "p-wine-kvevri", categoryId: "c-wine", name: "Kvevri Wine", nameKa: "ქვევრის ღვინო", sortOrder: 1 },
    { id: "p-tkemali", categoryId: "c-pickles", name: "Tkemali Sauce", nameKa: "ტყემალი", sortOrder: 1 },
    { id: "p-tarragon", categoryId: "c-herbs", name: "Tarragon", nameKa: "ტარხუნა", sortOrder: 1 },
  ];

  for (const p of products) {
    await db.insert(productsTable).values(p).onConflictDoNothing();
  }
  console.log(`  ✓ ${products.length} products`);

  // ── Demo Farmer Users ─────────────────────────────────────────────────
  const farmerUsers = [
    {
      id: "demo-farmer-1",
      email: "giorgi.maisuradze@agrolink.demo",
      firstName: "გიორგი",
      lastName: "მაისურაძე",
      profileImageUrl: null,
      role: "farmer" as const,
    },
    {
      id: "demo-farmer-2",
      email: "tamara.kvachantiradze@agrolink.demo",
      firstName: "თამარა",
      lastName: "ქვაჩანტირაძე",
      profileImageUrl: null,
      role: "farmer" as const,
    },
    {
      id: "demo-farmer-3",
      email: "davit.beridze@agrolink.demo",
      firstName: "დავით",
      lastName: "ბერიძე",
      profileImageUrl: null,
      role: "farmer" as const,
    },
    {
      id: "demo-farmer-4",
      email: "nino.kvaratskhelia@agrolink.demo",
      firstName: "ნინო",
      lastName: "კვარაცხელია",
      profileImageUrl: null,
      role: "farmer" as const,
    },
  ];

  const restaurantUsers = [
    {
      id: "demo-restaurant-1",
      email: "info@culinari.demo",
      firstName: "ლუკა",
      lastName: "ჯავახიშვილი",
      profileImageUrl: null,
      role: "restaurant" as const,
    },
    {
      id: "demo-restaurant-2",
      email: "info@pheasant.demo",
      firstName: "ანა",
      lastName: "ჩიქოვანი",
      profileImageUrl: null,
      role: "restaurant" as const,
    },
  ];

  for (const u of [...farmerUsers, ...restaurantUsers]) {
    await db.insert(usersTable).values(u).onConflictDoNothing();
  }
  console.log(`  ✓ ${farmerUsers.length + restaurantUsers.length} demo users`);

  // ── Farmer Profiles ───────────────────────────────────────────────────
  const farmerProfiles = [
    {
      id: "fp-1",
      userId: "demo-farmer-1",
      farmName: "მაისურაძის ფერმა",
      bio: "კახეთის მხარეში 25 წლიანი გამოცდილებით ოჯახური ფერმა. ვყიდით სეზონურ ბოსტნეულს და ხილს, ყველაფერი ეკოლოგიურად სუფთა.",
      phone: "+995 599 123 456",
      address: "სოფ. ვარდისუბანი, თელავი",
      regionId: "r-kakheti",
      municipalityId: "m-telavi",
      village: "ვარდისუბანი",
      agricultureTypes: ["vegetable_farming", "fruit_farming"],
      productTypes: ["organic", "seasonal"],
      completenessScore: 90,
    },
    {
      id: "fp-2",
      userId: "demo-farmer-2",
      farmName: "ქვაჩანტირაძის მეფუტკრეობა",
      bio: "ბუნებრივი მეფუტკრეობა გურიის მთიანეთში. ვაწარმოებთ სხვადასხვა სახეობის თაფლს და ფუტკრის პროდუქტებს.",
      phone: "+995 577 234 567",
      address: "სოფ. ნიგოეთი, ოზურგეთი",
      regionId: "r-guria",
      municipalityId: null,
      village: "ნიგოეთი",
      agricultureTypes: ["beekeeping"],
      productTypes: ["natural", "artisanal"],
      completenessScore: 85,
    },
    {
      id: "fp-3",
      userId: "demo-farmer-3",
      farmName: "ბერიძის ღვინის მეურნეობა",
      bio: "ოჯახური ღვინის მეურნეობა კახეთიდან. ვმზადებთ ქვევრის ღვინოს ტრადიციული ქართული მეთოდებით.",
      phone: "+995 598 345 678",
      address: "სოფ. ნაფარეული, სიღნაღი",
      regionId: "r-kakheti",
      municipalityId: "m-signagi",
      village: "ნაფარეული",
      agricultureTypes: ["viticulture", "winemaking"],
      productTypes: ["traditional", "kvevri"],
      completenessScore: 95,
    },
    {
      id: "fp-4",
      userId: "demo-farmer-4",
      farmName: "კვარაცხელიას საფოლხე",
      bio: "ეკოლოგიური მეურნეობა სამეგრელოში. ვაწარმოებთ ორგანულ ბოსტნეულს, ხილს და რძის პროდუქტებს.",
      phone: "+995 591 456 789",
      address: "სოფ. ხეთა, ზუგდიდი",
      regionId: "r-samegrelo",
      municipalityId: "m-zugdidi",
      village: "ხეთა",
      agricultureTypes: ["vegetable_farming", "dairy_farming"],
      productTypes: ["organic", "eco_certified"],
      completenessScore: 80,
    },
  ];

  for (const fp of farmerProfiles) {
    await db.insert(farmerProfilesTable).values(fp).onConflictDoNothing();
  }
  console.log(`  ✓ ${farmerProfiles.length} farmer profiles`);

  // ── Restaurant Profiles ───────────────────────────────────────────────
  const restaurantProfiles = [
    {
      id: "rp-1",
      userId: "demo-restaurant-1",
      companyName: "კულინარი",
      legalName: "შპს კულინარი",
      identificationCode: "205123456",
      phone: "+995 32 222 3456",
      businessTypes: ["restaurant", "catering"],
      businessSize: "medium" as const,
      branchCount: 3,
      primaryRegionId: "r-tbilisi",
      preferredDeliveryRegions: ["r-tbilisi", "r-kakheti"],
      preferredCategories: ["c-vegetables", "c-meat", "c-dairy"],
      orderFrequency: "weekly",
      interestedInRecurring: true,
      organicPreference: true,
      localOnlyPreference: false,
      completenessScore: 90,
    },
    {
      id: "rp-2",
      userId: "demo-restaurant-2",
      companyName: "მხეჩი",
      legalName: "შპს მხეჩი",
      identificationCode: "205234567",
      phone: "+995 32 299 4567",
      businessTypes: ["restaurant"],
      businessSize: "small" as const,
      branchCount: 1,
      primaryRegionId: "r-tbilisi",
      preferredDeliveryRegions: ["r-tbilisi"],
      preferredCategories: ["c-vegetables", "c-fruits", "c-herbs", "c-wine"],
      orderFrequency: "weekly",
      interestedInRecurring: true,
      organicPreference: true,
      localOnlyPreference: true,
      completenessScore: 85,
    },
  ];

  for (const rp of restaurantProfiles) {
    await db.insert(restaurantProfilesTable).values(rp).onConflictDoNothing();
  }
  console.log(`  ✓ ${restaurantProfiles.length} restaurant profiles`);

  // ── Verification Records ──────────────────────────────────────────────
  const verifications = [
    { id: "v-1", userId: "demo-farmer-1", status: "verified" as const, verifiedAt: new Date("2024-03-15") },
    { id: "v-2", userId: "demo-farmer-3", status: "verified" as const, verifiedAt: new Date("2024-04-01") },
    { id: "v-3", userId: "demo-farmer-2", status: "pending" as const },
    { id: "v-4", userId: "demo-farmer-4", status: "pending" as const },
  ];

  for (const v of verifications) {
    await db.insert(verificationRecordsTable).values(v).onConflictDoNothing();
  }
  console.log(`  ✓ ${verifications.length} verification records`);

  // ── Listings ──────────────────────────────────────────────────────────
  const listings = [
    {
      id: "l-001",
      farmerId: "demo-farmer-1",
      categoryId: "c-vegetables",
      productId: "p-tomato",
      productName: "პომიდორი",
      variety: "ჩერი პომიდორი",
      description: "კახეთის მზიანი კლიმატში მოყვანილი ახალი ჩერი პომიდორი. მოუვლელ ნიადაგზე, ქიმიური სასუქების გარეშე. გემო — ტკბილი, არარო.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "თელავი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-kakheti", "r-tbilisi"],
      pricePerUnit: "2.50",
      unitType: "კგ",
      minOrderQty: "10",
      availableStock: "500",
      priceNegotiable: true,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "200",
      supplyNotes: "კვირაში ორჯერ მოწოდება, ორშაბათს და პარასკევს",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-01"),
    },
    {
      id: "l-002",
      farmerId: "demo-farmer-1",
      categoryId: "c-vegetables",
      productId: "p-cucumber",
      productName: "კიტრი",
      variety: "ქართული",
      description: "ახალი ბოსტნის კიტრი, კახეთის სოფელ ვარდისუბნიდან. კრეფადია ყოველ დღე.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "თელავი",
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "1.80",
      unitType: "კგ",
      minOrderQty: "15",
      availableStock: "300",
      priceNegotiable: false,
      supplyFrequency: "daily" as const,
      supplyQtyPerPeriod: "100",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-05"),
    },
    {
      id: "l-003",
      farmerId: "demo-farmer-2",
      categoryId: "c-honey",
      productId: "p-honey",
      productName: "თაფლი — ბალახოვანი",
      variety: "სიდედრის ყვავილი",
      description: "გურიის მთებიდან. ბუნებრივი, არარაფინირებული. კრეფა — ივლისი-აგვისტო. შეიძლება კრისტალდება — ეს სისუფთავის ნიშანია.",
      status: "published" as const,
      regionId: "r-guria",
      municipality: null,
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "35.00",
      unitType: "კგ",
      minOrderQty: "5",
      availableStock: "80",
      priceNegotiable: true,
      supplyFrequency: "monthly" as const,
      supplyQtyPerPeriod: "20",
      publishedAt: new Date("2024-08-15"),
    },
    {
      id: "l-004",
      farmerId: "demo-farmer-3",
      categoryId: "c-wine",
      productId: "p-wine-kvevri",
      productName: "ქვევრის ღვინო — რქაწითელი",
      variety: "რქაწითელი",
      description: "ტრადიციული ქართული ქვევრის ტექნოლოგია. რქაწითელი ყურძენი სიღნაღის მხარიდან. ბუნებრივი, სულფიტების გარეშე. 2022 წლის.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "სიღნაღი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-kakheti", "r-tbilisi", "r-adjara"],
      pricePerUnit: "25.00",
      unitType: "ლ",
      minOrderQty: "12",
      availableStock: "600",
      priceNegotiable: false,
      supplyFrequency: "monthly" as const,
      supplyQtyPerPeriod: "100",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-05-01"),
    },
    {
      id: "l-005",
      farmerId: "demo-farmer-4",
      categoryId: "c-vegetables",
      productId: "p-eggplant",
      productName: "ბადრიჯანი",
      variety: "ქართული მუქი",
      description: "სამეგრელოს ორგანული ბადრიჯანი. მიწის ბუნებრივ სასუქებზე მოყვანილი. მოხელთებულია 10-25 სმ. ახალი, მკვრივი.",
      status: "published" as const,
      regionId: "r-samegrelo",
      municipality: "ზუგდიდი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-samegrelo", "r-imereti", "r-tbilisi"],
      pricePerUnit: "2.20",
      unitType: "კგ",
      minOrderQty: "10",
      availableStock: "200",
      priceNegotiable: true,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "80",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-10"),
    },
    {
      id: "l-006",
      farmerId: "demo-farmer-1",
      categoryId: "c-vegetables",
      productId: "p-pepper",
      productName: "წიწაკა — ტკბილი",
      variety: "ლამაზი ბულგარული",
      description: "ფერადი ბულგარული წიწაკა — წითელი, ყვითელი, მწვანე. კახეთის სეზონური მოსავალი. ახალი და ტკბილი.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "თელავი",
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "3.50",
      unitType: "კგ",
      minOrderQty: "10",
      availableStock: "150",
      priceNegotiable: false,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "60",
      productionType: "greenhouse" as const,
      publishedAt: new Date("2024-09-12"),
    },
    {
      id: "l-007",
      farmerId: "demo-farmer-3",
      categoryId: "c-fruits",
      productId: "p-grape",
      productName: "ყურძენი",
      variety: "საფერავი",
      description: "სიღნაღის საფერავი ყურძენი. განკუთვნილია ღვინის საწარმოებლად ან სუფრისთვის. მოსავლიანობა — სეპტემბრის ბოლო.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "სიღნაღი",
      deliveryType: "local_only" as const,
      deliveryRegions: [],
      pricePerUnit: "1.20",
      unitType: "კგ",
      minOrderQty: "100",
      availableStock: "5000",
      priceNegotiable: true,
      supplyFrequency: "one_time" as const,
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-01"),
    },
    {
      id: "l-008",
      farmerId: "demo-farmer-4",
      categoryId: "c-dairy",
      productId: "p-cheese",
      productName: "სულგუნი",
      variety: "ტრადიციული",
      description: "სამეგრელოს ტრადიციული სულგუნი, ხელნაკეთი. ძროხის ახალი რძიდან. ახალი პროდუქტი ყოველ კვირა.",
      status: "published" as const,
      regionId: "r-samegrelo",
      municipality: "ზუგდიდი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-samegrelo", "r-tbilisi"],
      pricePerUnit: "18.00",
      unitType: "კგ",
      minOrderQty: "3",
      availableStock: "40",
      priceNegotiable: false,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "15",
      productionType: "mixed" as const,
      publishedAt: new Date("2024-09-08"),
    },
    {
      id: "l-009",
      farmerId: "demo-farmer-1",
      categoryId: "c-dairy",
      productId: "p-egg",
      productName: "სოფლური კვერცხი",
      variety: "ქათმის",
      description: "ბუნებრივ პირობებში მოყვანილი ქათმების კვერცხი. კახეთის სოფელ ვარდისუბნიდან. ყვითელი გული, მდიდარი გემოთი.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "თელავი",
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "0.45",
      unitType: "ც",
      minOrderQty: "30",
      availableStock: "500",
      priceNegotiable: false,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "150",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-15"),
    },
    {
      id: "l-010",
      farmerId: "demo-farmer-2",
      categoryId: "c-nuts",
      productId: "p-walnut",
      productName: "კაკალი",
      variety: "ქართული გვიანი",
      description: "გურიის სოფლის კაკალი. ხელნაკეთი გარჩევა. ახლად მოხილული, მაღალ ხარისხის ბირთვები. ცხიმის შემცველობა 62%.",
      status: "published" as const,
      regionId: "r-guria",
      municipality: null,
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "12.00",
      unitType: "კგ",
      minOrderQty: "5",
      availableStock: "200",
      priceNegotiable: true,
      supplyFrequency: "monthly" as const,
      supplyQtyPerPeriod: "50",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-10-01"),
    },
    {
      id: "l-011",
      farmerId: "demo-farmer-3",
      categoryId: "c-fruits",
      productId: "p-apple",
      productName: "ვაშლი — გოლდენი",
      variety: "გოლდენ დელიშესი",
      description: "კახეთის მაღალმთიანი ვაშლი. საოჯახო ბაღი სიღნაღის ახლოს. ტკბილი, მწვანე-ყვითელი, მკვრივი. მოსავალი — ოქტომბერი.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "სიღნაღი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-kakheti", "r-tbilisi"],
      pricePerUnit: "2.80",
      unitType: "კგ",
      minOrderQty: "20",
      availableStock: "800",
      priceNegotiable: false,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "200",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-10-05"),
    },
    {
      id: "l-012",
      farmerId: "demo-farmer-4",
      categoryId: "c-meat",
      productId: "p-chicken",
      productName: "სოფლური ქათამი",
      variety: "ქართული",
      description: "სოფლური ქათამი, ბუნებრივ პირობებში გაზრდილი. სამეგრელოს საოჯახო მეფრინველეობა. ახალი, ყინულის გარეშე.",
      status: "published" as const,
      regionId: "r-samegrelo",
      municipality: "ზუგდიდი",
      deliveryType: "selected_regions" as const,
      deliveryRegions: ["r-samegrelo", "r-tbilisi", "r-imereti"],
      pricePerUnit: "22.00",
      unitType: "ც",
      minOrderQty: "5",
      availableStock: "30",
      priceNegotiable: true,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "10",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-20"),
    },
    {
      id: "l-013",
      farmerId: "demo-farmer-1",
      categoryId: "c-grains",
      productId: "p-corn",
      productName: "სიმინდი",
      variety: "ქართული ვარდისფერი",
      description: "კახეთის ტრადიციული ვარდისფერი სიმინდი. ხელნაკეთი მოვლა. განკუთვნილია ღომის, ლობიანის და სხვა ქართული კერძებისთვის.",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "თელავი",
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "0.90",
      unitType: "კგ",
      minOrderQty: "50",
      availableStock: "2000",
      priceNegotiable: true,
      supplyFrequency: "monthly" as const,
      supplyQtyPerPeriod: "500",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-10-10"),
    },
    {
      id: "l-014",
      farmerId: "demo-farmer-2",
      categoryId: "c-herbs",
      productId: "p-tarragon",
      productName: "ტარხუნა",
      variety: "ქართული",
      description: "სუნელი ქართული სამზარეულოსთვის. ახლად მოკრეფილი გურიაში. ძლიერი არომატი, მწვანე ფერი. ფხვნილი ან ახალი.",
      status: "published" as const,
      regionId: "r-guria",
      municipality: null,
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "8.00",
      unitType: "კგ",
      minOrderQty: "2",
      availableStock: "60",
      priceNegotiable: false,
      supplyFrequency: "weekly" as const,
      supplyQtyPerPeriod: "15",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-09-25"),
    },
    {
      id: "l-015",
      farmerId: "demo-farmer-3",
      categoryId: "c-pickles",
      productId: "p-tkemali",
      productName: "ტყემალი",
      variety: "წითელი და მწვანე",
      description: "ხელნაკეთი ტყემლის სოუსი კახეთიდან. გარეული ქლიავი, ახალი ნახმარი. ორი სახეობა: წითელი (ცხარე) და მწვანე (ნარნარი).",
      status: "published" as const,
      regionId: "r-kakheti",
      municipality: "სიღნაღი",
      deliveryType: "anywhere" as const,
      deliveryRegions: [],
      pricePerUnit: "15.00",
      unitType: "ლ",
      minOrderQty: "2",
      availableStock: "100",
      priceNegotiable: false,
      supplyFrequency: "monthly" as const,
      supplyQtyPerPeriod: "30",
      productionType: "open_field" as const,
      publishedAt: new Date("2024-10-12"),
    },
  ];

  for (const l of listings) {
    await db.insert(listingsTable).values(l).onConflictDoNothing();
  }
  console.log(`  ✓ ${listings.length} listings`);

  // ── Listing Images (Unsplash placeholders) ────────────────────────────
  const listingImages = [
    { id: "li-001", listingId: "l-001", url: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=800&q=80", sortOrder: 0 },
    { id: "li-002", listingId: "l-002", url: "https://images.unsplash.com/photo-1449300079323-02e209d9d3a6?w=800&q=80", sortOrder: 0 },
    { id: "li-003", listingId: "l-003", url: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80", sortOrder: 0 },
    { id: "li-004", listingId: "l-004", url: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=800&q=80", sortOrder: 0 },
    { id: "li-005", listingId: "l-005", url: "https://images.unsplash.com/photo-1634733988138-bf2c3a2a13fa?w=800&q=80", sortOrder: 0 },
    { id: "li-006", listingId: "l-006", url: "https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=800&q=80", sortOrder: 0 },
    { id: "li-007", listingId: "l-007", url: "https://images.unsplash.com/photo-1596363505729-4190a9506133?w=800&q=80", sortOrder: 0 },
    { id: "li-008", listingId: "l-008", url: "https://images.unsplash.com/photo-1599300188836-9c94bb8a7a00?w=800&q=80", sortOrder: 0 },
    { id: "li-009", listingId: "l-009", url: "https://images.unsplash.com/photo-1598965675045-45c5e72c7d05?w=800&q=80", sortOrder: 0 },
    { id: "li-010", listingId: "l-010", url: "https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=800&q=80", sortOrder: 0 },
    { id: "li-011", listingId: "l-011", url: "https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=800&q=80", sortOrder: 0 },
    { id: "li-012", listingId: "l-012", url: "https://images.unsplash.com/photo-1587593810167-a84920ea0781?w=800&q=80", sortOrder: 0 },
    { id: "li-013", listingId: "l-013", url: "https://images.unsplash.com/photo-1602771318726-2e3b6edcc38f?w=800&q=80", sortOrder: 0 },
    { id: "li-014", listingId: "l-014", url: "https://images.unsplash.com/photo-1622205313162-be1d5712a43f?w=800&q=80", sortOrder: 0 },
    { id: "li-015", listingId: "l-015", url: "https://images.unsplash.com/photo-1615484477778-ca3b77940c25?w=800&q=80", sortOrder: 0 },
  ];

  for (const img of listingImages) {
    await db.insert(listingImagesTable).values(img).onConflictDoNothing();
  }
  console.log(`  ✓ ${listingImages.length} listing images`);

  // ── Market Price References ────────────────────────────────────────────
  const priceRefs = [
    { id: "pr-001", productId: "p-tomato", categoryId: null, regionId: null, unit: "კგ", minPrice: "1.80", maxPrice: "4.50", avgPrice: "2.80", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-002", productId: "p-cucumber", categoryId: null, regionId: null, unit: "კგ", minPrice: "1.20", maxPrice: "3.00", avgPrice: "1.90", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-003", productId: "p-honey", categoryId: null, regionId: null, unit: "კგ", minPrice: "25.00", maxPrice: "60.00", avgPrice: "38.00", dataSource: "2024 Q2 ბაზრის ანალიზი", validFrom: new Date("2024-06-01") },
    { id: "pr-004", productId: "p-wine-kvevri", categoryId: null, regionId: null, unit: "ლ", minPrice: "18.00", maxPrice: "45.00", avgPrice: "28.00", dataSource: "2024 Q1 ბაზრის ანალიზი", validFrom: new Date("2024-04-01") },
    { id: "pr-005", productId: "p-eggplant", categoryId: null, regionId: null, unit: "კგ", minPrice: "1.50", maxPrice: "3.50", avgPrice: "2.30", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-006", productId: "p-cheese", categoryId: null, regionId: null, unit: "კგ", minPrice: "12.00", maxPrice: "28.00", avgPrice: "18.50", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-007", productId: "p-grape", categoryId: null, regionId: null, unit: "კგ", minPrice: "0.80", maxPrice: "2.50", avgPrice: "1.35", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-09-01") },
    { id: "pr-008", productId: "p-pepper", categoryId: null, regionId: null, unit: "კგ", minPrice: "2.50", maxPrice: "5.00", avgPrice: "3.40", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-009", productId: "p-walnut", categoryId: null, regionId: null, unit: "კგ", minPrice: "9.00", maxPrice: "18.00", avgPrice: "13.00", dataSource: "2024 Q4 ბაზრის ანალიზი", validFrom: new Date("2024-10-01") },
    { id: "pr-010", productId: "p-apple", categoryId: null, regionId: null, unit: "კგ", minPrice: "1.80", maxPrice: "4.50", avgPrice: "2.90", dataSource: "2024 Q4 ბაზრის ანალიზი", validFrom: new Date("2024-10-01") },
    { id: "pr-011", productId: "p-chicken", categoryId: null, regionId: null, unit: "ც", minPrice: "18.00", maxPrice: "30.00", avgPrice: "23.00", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-012", productId: "p-corn", categoryId: null, regionId: null, unit: "კგ", minPrice: "0.60", maxPrice: "1.40", avgPrice: "0.95", dataSource: "2024 Q4 ბაზრის ანალიზი", validFrom: new Date("2024-10-01") },
    { id: "pr-013", productId: "p-tarragon", categoryId: null, regionId: null, unit: "კგ", minPrice: "5.00", maxPrice: "12.00", avgPrice: "8.50", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
    { id: "pr-014", productId: "p-tkemali", categoryId: null, regionId: null, unit: "ლ", minPrice: "10.00", maxPrice: "22.00", avgPrice: "15.00", dataSource: "2024 Q4 ბაზრის ანალიზი", validFrom: new Date("2024-10-01") },
    { id: "pr-015", productId: "p-egg", categoryId: null, regionId: null, unit: "ც", minPrice: "0.35", maxPrice: "0.65", avgPrice: "0.48", dataSource: "2024 Q3 ბაზრის ანალიზი", validFrom: new Date("2024-07-01") },
  ];

  for (const pr of priceRefs) {
    await db.insert(priceReferencesTable).values(pr).onConflictDoNothing();
  }
  console.log(`  ✓ ${priceRefs.length} market price references`);

  console.log("✅ Seeding complete!");
  await pool.end();
}

seed().catch(e => {
  console.error("❌ Seed failed:", e);
  process.exit(1);
});
