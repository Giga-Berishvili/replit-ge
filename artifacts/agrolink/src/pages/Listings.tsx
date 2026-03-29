import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Input, Button, Card } from "@/components/ui/design-system";
import { ListingCard } from "@/components/shared/ListingCard";
import {
  useListListings, useListCategories, useListRegions,
  useGetCurrentUser, useGetSavedItems, useListProductsByCategory,
} from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@workspace/replit-auth-web";
import { useBehaviorTracker } from "@/hooks/use-behavior-tracker";
import {
  Search, Filter, SlidersHorizontal, X, ChevronDown, CheckCircle2, ChevronRight,
  Tag, Package, FileText,
} from "lucide-react";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
type Suggestion = {
  type: "product" | "category" | "listing_name";
  id?: string;
  name: string;
  categoryId?: string;
  productId?: string;
};
function useSearchSuggestions(q: string) {
  return useQuery<{ suggestions: Suggestion[] }>({
    queryKey: ["search-suggestions", q],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/search-suggestions?q=${encodeURIComponent(q)}`, { credentials: "include" });
      if (!r.ok) return { suggestions: [] };
      return r.json();
    },
    enabled: q.trim().length >= 2,
    staleTime: 60 * 1000,
  });
}

function parseFilters(search: string) {
  const p = new URLSearchParams(search);
  return {
    q: p.get("q") || "",
    categoryId: p.get("category") || "",
    productId: p.get("product") || "",
    regionId: p.get("region") || "",
    verifiedOnly: p.get("verified") === "1",
    deliveryAvailable: p.get("delivery") === "1",
    recurringSupply: p.get("recurring") === "1",
    sort: (p.get("sort") || "newest") as "newest" | "price_asc" | "price_desc",
    priceMin: p.get("pmin") ? parseFloat(p.get("pmin")!) : undefined,
    priceMax: p.get("pmax") ? parseFloat(p.get("pmax")!) : undefined,
  };
}

function buildSearch(filters: ReturnType<typeof parseFilters>) {
  const p = new URLSearchParams();
  if (filters.q) p.set("q", filters.q);
  if (filters.categoryId) p.set("category", filters.categoryId);
  if (filters.productId) p.set("product", filters.productId);
  if (filters.regionId) p.set("region", filters.regionId);
  if (filters.verifiedOnly) p.set("verified", "1");
  if (filters.deliveryAvailable) p.set("delivery", "1");
  if (filters.recurringSupply) p.set("recurring", "1");
  if (filters.sort !== "newest") p.set("sort", filters.sort);
  if (filters.priceMin != null) p.set("pmin", String(filters.priceMin));
  if (filters.priceMax != null) p.set("pmax", String(filters.priceMax));
  const s = p.toString();
  return s ? `?${s}` : "";
}

const SORT_OPTIONS = [
  { value: "newest", label: "უახლესი" },
  { value: "price_asc", label: "ფასი: ↑" },
  { value: "price_desc", label: "ფასი: ↓" },
];

interface FilterPanelProps {
  filters: ReturnType<typeof parseFilters>;
  setFilter: (patch: Partial<ReturnType<typeof parseFilters>>) => void;
  clearAll: () => void;
  categories: { id: string; nameKa: string; icon?: string | null }[];
  subcategories: { id: string; nameKa: string }[];
  regions: { id: string; nameKa: string }[];
  priceMinInput: string;
  priceMaxInput: string;
  setPriceMinInput: (v: string) => void;
  setPriceMaxInput: (v: string) => void;
  applyPriceRange: () => void;
}

function FilterContent({
  filters, setFilter, clearAll,
  categories, subcategories, regions,
  priceMinInput, priceMaxInput, setPriceMinInput, setPriceMaxInput, applyPriceRange,
}: FilterPanelProps) {
  const [expandedCat, setExpandedCat] = useState<string | null>(filters.categoryId || null);

  useEffect(() => {
    if (filters.categoryId) setExpandedCat(filters.categoryId);
    else setExpandedCat(null);
  }, [filters.categoryId]);

  const activeFilterCount = [
    filters.categoryId, filters.productId, filters.regionId,
    filters.verifiedOnly, filters.deliveryAvailable, filters.recurringSupply,
    filters.priceMin != null, filters.priceMax != null,
  ].filter(Boolean).length;

  const selectedCat = categories.find(c => c.id === filters.categoryId);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-2 font-bold text-lg">
          <Filter className="w-5 h-5 text-primary" /> ფილტრები
        </div>
        {activeFilterCount > 0 && (
          <button onClick={clearAll} className="text-xs text-primary font-medium hover:underline">
            გასუფთავება
          </button>
        )}
      </div>

      {/* Category + Subcategory */}
      <div>
        <h4 className="font-semibold mb-3 text-sm">კატეგორია</h4>
        <div className="space-y-0.5">
          <button
            onClick={() => setFilter({ categoryId: "", productId: "" })}
            className={`block w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              !filters.categoryId ? "bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            ყველა კატეგორია
          </button>

          {categories.map(cat => {
            const isSelected = filters.categoryId === cat.id;
            const isExpanded = expandedCat === cat.id;

            return (
              <div key={cat.id}>
                {/* Category row */}
                <button
                  onClick={() => {
                    if (isSelected) {
                      setExpandedCat(isExpanded ? null : cat.id);
                    } else {
                      setFilter({ categoryId: cat.id, productId: "" });
                      setExpandedCat(cat.id);
                    }
                  }}
                  className={`flex items-center gap-2 w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isSelected
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-muted text-foreground"
                  }`}
                >
                  <span className="text-base shrink-0">{cat.icon}</span>
                  <span className="flex-1">{cat.nameKa}</span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform ${
                      isExpanded ? "rotate-90" : ""
                    }`}
                  />
                </button>

                {/* Subcategory list — shown when expanded */}
                {isExpanded && subcategories.length > 0 && (
                  <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-primary/20 pl-3">
                    <button
                      onClick={() => setFilter({ productId: "" })}
                      className={`block w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        !filters.productId
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      ყველა {cat.nameKa}
                    </button>
                    {subcategories.map(sub => (
                      <button
                        key={sub.id}
                        onClick={() => setFilter({ productId: sub.id })}
                        className={`block w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          filters.productId === sub.id
                            ? "bg-primary text-primary-foreground"
                            : "hover:bg-muted text-foreground"
                        }`}
                      >
                        {sub.nameKa}
                      </button>
                    ))}
                  </div>
                )}

                {isExpanded && subcategories.length === 0 && (
                  <div className="ml-7 mt-0.5 pb-1">
                    <p className="text-xs text-muted-foreground px-2">ქვეკატეგორია არ არის</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active subcategory summary */}
        {selectedCat && filters.productId && (
          <div className="mt-2 px-3 py-1.5 bg-primary/5 rounded-lg flex items-center justify-between">
            <span className="text-xs text-primary font-medium">
              {selectedCat.icon} {selectedCat.nameKa} →{" "}
              {subcategories.find(s => s.id === filters.productId)?.nameKa || filters.productId}
            </span>
            <button onClick={() => setFilter({ productId: "" })} className="text-primary hover:text-primary/70">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Region */}
      <div>
        <h4 className="font-semibold mb-3 text-sm">რეგიონი</h4>
        <select
          value={filters.regionId}
          onChange={(e) => setFilter({ regionId: e.target.value })}
          className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">ყველა რეგიონი</option>
          {regions.map(r => (
            <option key={r.id} value={r.id}>{r.nameKa}</option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <h4 className="font-semibold mb-3 text-sm">ფასის დიაპაზონი (₾)</h4>
        <div className="flex gap-2 items-center">
          <Input
            type="number"
            placeholder="მინ."
            value={priceMinInput}
            onChange={e => setPriceMinInput(e.target.value)}
            className="text-sm"
            min="0"
          />
          <span className="text-muted-foreground shrink-0">–</span>
          <Input
            type="number"
            placeholder="მაქს."
            value={priceMaxInput}
            onChange={e => setPriceMaxInput(e.target.value)}
            className="text-sm"
            min="0"
          />
        </div>
        <button
          onClick={applyPriceRange}
          className="mt-2 text-xs text-primary font-medium hover:underline"
        >
          გამოყენება
        </button>
        {(filters.priceMin != null || filters.priceMax != null) && (
          <button
            onClick={() => {
              setFilter({ priceMin: undefined, priceMax: undefined });
              setPriceMinInput("");
              setPriceMaxInput("");
            }}
            className="ml-3 mt-2 text-xs text-muted-foreground hover:text-destructive"
          >
            <X className="w-3 h-3 inline" /> გასუფთავება
          </button>
        )}
      </div>

      {/* Status & Delivery */}
      <div>
        <h4 className="font-semibold mb-3 text-sm">სტატუსი</h4>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer p-2 hover:bg-muted rounded-lg">
            <input
              type="checkbox"
              checked={filters.verifiedOnly}
              onChange={(e) => setFilter({ verifiedOnly: e.target.checked })}
              className="w-4 h-4 rounded accent-primary"
            />
            <span className="text-sm font-medium">მხოლოდ ვერიფიცირებული</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer p-2 hover:bg-muted rounded-lg">
            <input
              type="checkbox"
              checked={filters.deliveryAvailable}
              onChange={(e) => setFilter({ deliveryAvailable: e.target.checked })}
              className="w-4 h-4 rounded accent-primary"
            />
            <span className="text-sm font-medium">მიტანა შესაძლებელია</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer p-2 hover:bg-muted rounded-lg">
            <input
              type="checkbox"
              checked={filters.recurringSupply}
              onChange={(e) => setFilter({ recurringSupply: e.target.checked })}
              className="w-4 h-4 rounded accent-primary"
            />
            <span className="text-sm font-medium">მუდმივი მარაგი</span>
          </label>
        </div>
      </div>
    </div>
  );
}

export default function Listings() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const [showSheet, setShowSheet] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [priceMinInput, setPriceMinInput] = useState("");
  const [priceMaxInput, setPriceMaxInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const { track } = useBehaviorTracker();

  const { data: suggestionsData } = useSearchSuggestions(searchInput);
  const suggestions = suggestionsData?.suggestions ?? [];

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filters = parseFilters(search);

  useEffect(() => {
    setSearchInput(filters.q);
    setPriceMinInput(filters.priceMin != null ? String(filters.priceMin) : "");
    setPriceMaxInput(filters.priceMax != null ? String(filters.priceMax) : "");
  }, [search]);

  useEffect(() => {
    const t = setTimeout(() => {
      setLocation("/listings" + buildSearch({ ...filters, q: searchInput }), { replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const setFilter = (patch: Partial<ReturnType<typeof parseFilters>>) => {
    setLocation("/listings" + buildSearch({ ...filters, ...patch }), { replace: true });
  };

  const applyPriceRange = () => {
    const pmin = priceMinInput ? parseFloat(priceMinInput) : undefined;
    const pmax = priceMaxInput ? parseFloat(priceMaxInput) : undefined;
    setFilter({ priceMin: pmin, priceMax: pmax });
  };

  const { data: pageData, isLoading } = useListListings({
    search: filters.q || undefined,
    categoryId: filters.categoryId || undefined,
    productId: filters.productId || undefined,
    regionId: filters.regionId || undefined,
    verifiedOnly: filters.verifiedOnly || undefined,
    deliveryAvailable: filters.deliveryAvailable || undefined,
    recurringSupply: filters.recurringSupply || undefined,
    minPrice: filters.priceMin,
    maxPrice: filters.priceMax,
    sort: filters.sort !== "newest" ? filters.sort : undefined,
    limit: 24,
  });

  const { data: categories } = useListCategories();
  const { data: regions } = useListRegions();
  const { data: productsData } = useListProductsByCategory(filters.categoryId, {
    query: { enabled: !!filters.categoryId },
  });

  const { user } = useAuth();
  const { data: currentUser } = useGetCurrentUser({ query: { enabled: !!user } });
  const isRestaurant = currentUser?.role === "restaurant";
  const { data: savedData } = useGetSavedItems({ query: { enabled: isRestaurant } });
  const savedListingIds = new Set(savedData?.savedListings?.map(sl => sl.listingId) ?? []);

  const listings = pageData?.listings ?? [];

  const sortedListings = [...listings]
    .filter(l => {
      const price = parseFloat(l.pricePerUnit || "0");
      if (filters.priceMin != null && price < filters.priceMin) return false;
      if (filters.priceMax != null && price > filters.priceMax) return false;
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "price_asc") {
        return parseFloat(a.pricePerUnit || "0") - parseFloat(b.pricePerUnit || "0");
      }
      if (filters.sort === "price_desc") {
        return parseFloat(b.pricePerUnit || "0") - parseFloat(a.pricePerUnit || "0");
      }
      return 0;
    });

  const activeFilterCount = [
    filters.categoryId, filters.productId, filters.regionId,
    filters.verifiedOnly, filters.deliveryAvailable, filters.recurringSupply,
    filters.priceMin != null, filters.priceMax != null,
  ].filter(Boolean).length;

  const clearAll = () => {
    setSearchInput("");
    setPriceMinInput("");
    setPriceMaxInput("");
    setLocation("/listings");
  };

  const catList = categories?.categories ?? [];
  const regionList = regions?.regions ?? [];
  const subcategoryList = productsData?.products ?? [];

  const filterProps: FilterPanelProps = {
    filters, setFilter, clearAll,
    categories: catList,
    subcategories: subcategoryList,
    regions: regionList,
    priceMinInput, priceMaxInput,
    setPriceMinInput, setPriceMaxInput, applyPriceRange,
  };

  const activeCat = catList.find(c => c.id === filters.categoryId);
  const activeSub = subcategoryList.find(s => s.id === filters.productId);

  return (
    <AppLayout>
      <PageTransition>
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">პროდუქტების კატალოგი</h1>
          <p className="text-muted-foreground">
            იპოვეთ საუკეთესო ხარისხის პროდუქცია პირდაპირ ფერმერებისგან
          </p>
        </div>

        {/* Search + Controls */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1" ref={searchBoxRef}>
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5 z-10" />
            <Input
              placeholder="მოძებნეთ პროდუქტი, კატეგორია..."
              className="pl-12"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => { if (searchInput.length >= 2) setShowSuggestions(true); }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setShowSuggestions(false);
                if (e.key === "Enter") {
                  setShowSuggestions(false);
                  if (searchInput.trim()) {
                    track({ eventType: "search", queryText: searchInput.trim() });
                  }
                }
              }}
            />
            {searchInput && (
              <button
                onClick={() => { setSearchInput(""); setShowSuggestions(false); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground z-10"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Suggestions dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-background border border-border rounded-xl shadow-lg z-50 overflow-hidden">
                <div className="p-1">
                  {suggestions.map((s, i) => (
                    <button
                      key={`${s.type}:${s.id ?? s.name}`}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-muted text-left transition-colors group"
                      onMouseDown={(e) => {
                        e.preventDefault(); // prevent input blur
                        setShowSuggestions(false);
                        if (s.type === "category" && s.id) {
                          setSearchInput("");
                          setLocation("/listings" + buildSearch({ ...parseFilters(search), categoryId: s.id, productId: "" }));
                          track({ eventType: "click_category", categoryId: s.id });
                        } else if (s.type === "product" && s.id) {
                          setSearchInput("");
                          setLocation("/listings" + buildSearch({ ...parseFilters(search), categoryId: s.categoryId || "", productId: s.id }));
                          track({ eventType: "click_category", categoryId: s.categoryId, productId: s.id });
                        } else {
                          setSearchInput(s.name);
                          track({ eventType: "search", queryText: s.name, productId: s.productId, categoryId: s.categoryId });
                        }
                      }}
                    >
                      {s.type === "category" ? (
                        <Tag className="w-4 h-4 text-primary shrink-0" />
                      ) : s.type === "product" ? (
                        <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Search className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-foreground">{s.name}</span>
                        {s.type === "category" && (
                          <span className="ml-2 text-xs text-muted-foreground">კატეგორია</span>
                        )}
                        {s.type === "product" && (
                          <span className="ml-2 text-xs text-muted-foreground">პროდუქტი</span>
                        )}
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
                <div className="border-t border-border px-3 py-2 bg-muted/30">
                  <p className="text-[11px] text-muted-foreground">Enter — ძიება ყველა შედეგში</p>
                </div>
              </div>
            )}
          </div>

          {/* Sort */}
          <div className="relative">
            <select
              value={filters.sort}
              onChange={(e) => setFilter({ sort: e.target.value as typeof filters.sort })}
              className="appearance-none pl-4 pr-10 py-3 border border-border rounded-xl bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
            >
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>

          {/* Mobile filter button */}
          <Button
            variant="outline"
            className={`lg:hidden shrink-0 relative ${activeFilterCount > 0 ? "border-primary text-primary" : ""}`}
            onClick={() => setShowSheet(true)}
          >
            <SlidersHorizontal className="w-5 h-5 mr-2" />
            ფილტრი
            {activeFilterCount > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-primary text-primary-foreground text-xs rounded-full flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Active filter chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {activeCat && !filters.productId && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                {activeCat.icon} {activeCat.nameKa}
                <button onClick={() => setFilter({ categoryId: "", productId: "" })}><X className="w-3 h-3" /></button>
              </span>
            )}
            {activeCat && activeSub && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                {activeCat.icon} {activeCat.nameKa} → {activeSub.nameKa}
                <button onClick={() => setFilter({ productId: "" })}><X className="w-3 h-3" /></button>
              </span>
            )}
            {filters.regionId && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                {regionList.find(r => r.id === filters.regionId)?.nameKa || filters.regionId}
                <button onClick={() => setFilter({ regionId: "" })}><X className="w-3 h-3" /></button>
              </span>
            )}
            {(filters.priceMin != null || filters.priceMax != null) && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                ₾{filters.priceMin ?? 0}–{filters.priceMax ?? "∞"}
                <button onClick={() => { setFilter({ priceMin: undefined, priceMax: undefined }); setPriceMinInput(""); setPriceMaxInput(""); }}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {filters.verifiedOnly && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                ✓ ვერიფიცირებული
                <button onClick={() => setFilter({ verifiedOnly: false })}><X className="w-3 h-3" /></button>
              </span>
            )}
            {filters.deliveryAvailable && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                🚚 მიტანით
                <button onClick={() => setFilter({ deliveryAvailable: false })}><X className="w-3 h-3" /></button>
              </span>
            )}
            {filters.recurringSupply && (
              <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                🔄 მუდმივი მარაგი
                <button onClick={() => setFilter({ recurringSupply: false })}><X className="w-3 h-3" /></button>
              </span>
            )}
            <button
              onClick={clearAll}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
            >
              გასუფთავება
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Desktop Sidebar Filters */}
          <div className="hidden lg:block w-72 shrink-0">
            <Card className="p-6 sticky top-24">
              <FilterContent {...filterProps} />
            </Card>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {!isLoading && (
              <p className="text-sm text-muted-foreground mb-5">
                {sortedListings.length} განცხადება ნაპოვნია
                {activeCat && (
                  <span className="ml-1">
                    · {activeCat.icon} {activeCat.nameKa}
                    {activeSub && <span> → {activeSub.nameKa}</span>}
                  </span>
                )}
              </p>
            )}

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="h-80 bg-muted animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : sortedListings.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {sortedListings.map(listing => (
                  <ListingCard key={listing.id} listing={listing} savedListingIds={isRestaurant ? savedListingIds : undefined} />
                ))}
              </div>
            ) : (
              <Card className="p-16 text-center border-dashed">
                <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-xl font-bold mb-2">ვერ მოიძებნა</h3>
                <p className="text-muted-foreground mb-6">
                  ამ კრიტერიუმებით პროდუქტები არ იძებნება.
                </p>
                <Button variant="outline" onClick={clearAll}>
                  ფილტრების გასუფთავება
                </Button>
              </Card>
            )}
          </div>
        </div>
      </PageTransition>

      {/* Mobile Bottom Sheet */}
      {showSheet && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setShowSheet(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-background rounded-t-3xl shadow-2xl border-t border-border max-h-[85vh] flex flex-col">
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 bg-muted-foreground/30 rounded-full" />
            </div>
            <div className="flex items-center justify-between px-6 pb-4 pt-2 shrink-0 border-b border-border">
              <h3 className="text-lg font-bold">ფილტრები</h3>
              <button
                onClick={() => setShowSheet(false)}
                className="p-2 rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 px-6 py-4">
              <FilterContent {...filterProps} />
            </div>
            <div className="px-6 py-4 shrink-0 border-t border-border">
              <Button
                className="w-full"
                onClick={() => setShowSheet(false)}
              >
                <CheckCircle2 className="w-5 h-5 mr-2" />
                {activeFilterCount > 0 ? `${activeFilterCount} ფილტრი გამოყენებულია` : "დახურვა"}
              </Button>
            </div>
          </div>
        </>
      )}
    </AppLayout>
  );
}
