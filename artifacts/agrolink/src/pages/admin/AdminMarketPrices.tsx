import { useState, useMemo } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import {
  TrendingUp, Plus, Pencil, Trash2, RefreshCw, Search,
  MapPin, Package, Info, ChevronDown, ChevronUp, X, Save,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const apiUrl = (path: string) => `${BASE}/api${path}`;

type PriceEntry = {
  id: string;
  productId: string | null;
  productName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  regionId: string | null;
  regionName: string;
  unit: string;
  minPrice: number;
  avgPrice: number;
  maxPrice: number;
  dataSource: string | null;
  notes: string | null;
  validFrom: string;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
};

type Catalog = {
  prices: PriceEntry[];
  products: { id: string; name: string; categoryId: string }[];
  categories: { id: string; name: string }[];
  regions: { id: string; name: string }[];
};

const UNIT_SUGGESTIONS = ["კგ", "ლ", "ც", "ტ", "კუბ.მ", "კოლოფი", "კონა", "ბოთლი"];

function PriceBar({ min, avg, max }: { min: number; avg: number; max: number }) {
  if (max === min) return null;
  const avgPct = ((avg - min) / (max - min)) * 100;
  return (
    <div className="relative h-1.5 bg-gray-200 rounded-full w-24 mt-1">
      <div className="absolute top-0 left-0 h-full bg-primary/30 rounded-full" style={{ width: "100%" }} />
      <div
        className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-primary rounded-full border-2 border-white shadow"
        style={{ left: `${avgPct}%`, transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}

type FormState = {
  productId: string;
  categoryId: string;
  regionId: string;
  unit: string;
  minPrice: string;
  avgPrice: string;
  maxPrice: string;
  dataSource: string;
  notes: string;
  validFrom: string;
  validUntil: string;
};

const emptyForm = (): FormState => ({
  productId: "", categoryId: "", regionId: "", unit: "კგ",
  minPrice: "", avgPrice: "", maxPrice: "",
  dataSource: "AgroLink Georgia", notes: "",
  validFrom: new Date().toISOString().split("T")[0],
  validUntil: "",
});

function PriceModal({
  entry, catalog, onClose, onSave,
}: {
  entry?: PriceEntry;
  catalog: Catalog;
  onClose: () => void;
  onSave: (data: Partial<FormState>) => void;
}) {
  const [form, setForm] = useState<FormState>(entry ? {
    productId: entry.productId ?? "",
    categoryId: entry.categoryId ?? "",
    regionId: entry.regionId ?? "",
    unit: entry.unit,
    minPrice: String(entry.minPrice),
    avgPrice: String(entry.avgPrice),
    maxPrice: String(entry.maxPrice),
    dataSource: entry.dataSource ?? "",
    notes: entry.notes ?? "",
    validFrom: entry.validFrom.split("T")[0],
    validUntil: entry.validUntil ? entry.validUntil.split("T")[0] : "",
  } : emptyForm());

  const set = (k: keyof FormState, v: string) => setForm(f => ({ ...f, [k]: v }));

  // Auto-fill category when product is selected
  const handleProductChange = (v: string) => {
    set("productId", v);
    if (v) {
      const prod = catalog.products.find(p => p.id === v);
      if (prod && !form.categoryId) set("categoryId", prod.categoryId);
    }
  };

  // Auto-compute avg from min/max if both are set
  const handleMinMaxBlur = () => {
    const mn = parseFloat(form.minPrice);
    const mx = parseFloat(form.maxPrice);
    if (!isNaN(mn) && !isNaN(mx) && !form.avgPrice) {
      set("avgPrice", ((mn + mx) / 2).toFixed(2));
    }
  };

  const valid = form.unit && form.minPrice && form.avgPrice && form.maxPrice
    && !isNaN(Number(form.minPrice)) && !isNaN(Number(form.avgPrice)) && !isNaN(Number(form.maxPrice))
    && Number(form.minPrice) <= Number(form.avgPrice) && Number(form.avgPrice) <= Number(form.maxPrice);

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-background rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-background border-b border-border px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{entry ? "ფასის რედაქტირება" : "ახალი ფასი"}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Product / Category */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">პროდუქტი</label>
              <select
                value={form.productId}
                onChange={e => handleProductChange(e.target.value)}
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">— ყველა —</option>
                {catalog.categories.map(c => (
                  <optgroup key={c.id} label={c.name}>
                    {catalog.products.filter(p => p.categoryId === c.id).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">კატეგორია</label>
              <select
                value={form.categoryId}
                onChange={e => set("categoryId", e.target.value)}
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">— ყველა —</option>
                {catalog.categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Region */}
          <div>
            <label className="text-sm font-medium block mb-1.5">რეგიონი</label>
            <select
              value={form.regionId}
              onChange={e => set("regionId", e.target.value)}
              className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">— ეროვნული (ყველა რეგიონი) —</option>
              {catalog.regions.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          {/* Unit */}
          <div>
            <label className="text-sm font-medium block mb-1.5">ერთეული <span className="text-destructive">*</span></label>
            <div className="flex gap-2 items-center">
              <input
                value={form.unit}
                onChange={e => set("unit", e.target.value)}
                className="flex-1 border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="კგ, ლ, ც..."
              />
              <div className="flex gap-1 flex-wrap">
                {UNIT_SUGGESTIONS.map(u => (
                  <button key={u} type="button" onClick={() => set("unit", u)}
                    className={`px-2 py-1 text-xs rounded-lg border transition-colors ${form.unit === u ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}
                  >{u}</button>
                ))}
              </div>
            </div>
          </div>

          {/* Prices */}
          <div>
            <label className="text-sm font-medium block mb-1.5">ფასი (₾) <span className="text-destructive">*</span></label>
            <div className="grid grid-cols-3 gap-2">
              {(["minPrice", "avgPrice", "maxPrice"] as const).map((k, i) => (
                <div key={k}>
                  <span className="text-xs text-muted-foreground block mb-1">{["მინ.", "საშ.", "მაქს."][i]}</span>
                  <input
                    type="number" step="0.01" min="0"
                    value={form[k]}
                    onChange={e => set(k, e.target.value)}
                    onBlur={k !== "avgPrice" ? handleMinMaxBlur : undefined}
                    className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="0.00"
                  />
                </div>
              ))}
            </div>
            {form.minPrice && form.avgPrice && form.maxPrice && (
              Number(form.minPrice) > Number(form.avgPrice) || Number(form.avgPrice) > Number(form.maxPrice)
            ) && (
              <p className="text-destructive text-xs mt-1">მინ ≤ საშ ≤ მაქს</p>
            )}
          </div>

          {/* Data source */}
          <div>
            <label className="text-sm font-medium block mb-1.5">წყარო</label>
            <input
              value={form.dataSource}
              onChange={e => set("dataSource", e.target.value)}
              className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="AgroLink Georgia"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-sm font-medium block mb-1.5">შენიშვნა</label>
            <textarea
              value={form.notes}
              onChange={e => set("notes", e.target.value)}
              rows={2}
              className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              placeholder="დამატებითი ინფორმაცია..."
            />
          </div>

          {/* Valid from / until */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">მოქმედი თარიღიდან</label>
              <input type="date" value={form.validFrom} onChange={e => set("validFrom", e.target.value)}
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">მოქმედია მდე (სურვ.)</label>
              <input type="date" value={form.validUntil} onChange={e => set("validUntil", e.target.value)}
                className="w-full border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-background border-t border-border px-6 py-4 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>გაუქმება</Button>
          <Button onClick={() => onSave(form)} disabled={!valid}>
            <Save className="w-4 h-4 mr-1.5" />
            {entry ? "შენახვა" : "დამატება"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminMarketPrices() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [filterRegion, setFilterRegion] = useState("");
  const [editEntry, setEditEntry] = useState<PriceEntry | "new" | null>(null);

  const { data, isLoading, refetch } = useQuery<Catalog>({
    queryKey: ["admin-market-prices"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/admin/market-prices"), { credentials: "include" });
      if (!r.ok) throw new Error("Failed to fetch");
      return r.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (body: object) => {
      const r = await fetch(apiUrl("/admin/market-prices"), {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error("Failed");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-market-prices"] }); setEditEntry(null); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: object }) => {
      const r = await fetch(apiUrl(`/admin/market-prices/${id}`), {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error("Failed");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-market-prices"] }); setEditEntry(null); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(apiUrl(`/admin/market-prices/${id}`), {
        method: "DELETE", credentials: "include",
      });
      if (!r.ok) throw new Error("Failed");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-market-prices"] }),
  });

  const handleSave = (form: Partial<FormState>, id?: string) => {
    const body = {
      productId: form!.productId || null,
      categoryId: form!.categoryId || null,
      regionId: form!.regionId || null,
      unit: form!.unit,
      minPrice: Number(form!.minPrice),
      avgPrice: Number(form!.avgPrice),
      maxPrice: Number(form!.maxPrice),
      dataSource: form!.dataSource || null,
      notes: form!.notes || null,
      validFrom: form!.validFrom || new Date().toISOString(),
      validUntil: form!.validUntil || null,
    };
    if (id) updateMutation.mutate({ id, body });
    else createMutation.mutate(body);
  };

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.prices.filter(p => {
      if (filterCat && p.categoryId !== filterCat) return false;
      if (filterRegion === "national" && p.regionId !== null) return false;
      if (filterRegion && filterRegion !== "national" && p.regionId !== filterRegion) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          (p.productName ?? "").toLowerCase().includes(q) ||
          (p.categoryName ?? "").toLowerCase().includes(q) ||
          (p.regionName ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, filterCat, filterRegion, search]);

  const stats = useMemo(() => {
    if (!data) return null;
    const national = data.prices.filter(p => !p.regionId).length;
    const regional = data.prices.filter(p => !!p.regionId).length;
    const cats = new Set(data.prices.map(p => p.categoryId).filter(Boolean)).size;
    return { total: data.prices.length, national, regional, cats };
  }, [data]);

  return (
    <AdminLayout title="საბაზრო ფასები">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">საბაზრო ფასები</h1>
            <p className="text-muted-foreground text-sm mt-0.5">პროდუქტების სარეფერენციო ფასების მართვა</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button size="sm" onClick={() => setEditEntry("new")}>
              <Plus className="w-4 h-4 mr-1.5" />
              ახალი ჩანაწერი
            </Button>
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "სულ ჩანაწერი", value: stats.total, sub: "ფასი", color: "text-primary" },
              { label: "ეროვნული", value: stats.national, sub: "საბაზრო ფასი", color: "text-blue-600" },
              { label: "რეგიონული", value: stats.regional, sub: "ლოკალური ფასი", color: "text-violet-600" },
              { label: "კატეგორია", value: stats.cats, sub: "დაფარული", color: "text-emerald-600" },
            ].map(s => (
              <Card key={s.label} className="p-4">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{s.sub}</p>
              </Card>
            ))}
          </div>
        )}

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="პროდუქტი, კატეგორია..."
                className="w-full pl-9 pr-3 py-2.5 border border-border rounded-xl bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <select
              value={filterCat} onChange={e => setFilterCat(e.target.value)}
              className="border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">ყველა კატეგორია</option>
              {data?.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select
              value={filterRegion} onChange={e => setFilterRegion(e.target.value)}
              className="border border-border rounded-xl px-3 py-2.5 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">ყველა რეგიონი</option>
              <option value="national">ეროვნული</option>
              {data?.regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </Card>

        {/* Table */}
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
              იტვირთება...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">ჩანაწერი ვერ მოიძებნა</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left font-medium text-muted-foreground px-4 py-3">პროდუქტი / კატეგორია</th>
                    <th className="text-left font-medium text-muted-foreground px-4 py-3">რეგიონი</th>
                    <th className="text-left font-medium text-muted-foreground px-4 py-3">ფასი (₾ / ერთ.)</th>
                    <th className="text-left font-medium text-muted-foreground px-4 py-3">წყარო</th>
                    <th className="text-left font-medium text-muted-foreground px-4 py-3">განახლება</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(entry => (
                    <tr key={entry.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        {entry.productName ? (
                          <div>
                            <span className="font-medium">{entry.productName}</span>
                            {entry.categoryName && <span className="text-xs text-muted-foreground ml-1.5">({entry.categoryName})</span>}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground italic">{entry.categoryName ?? "ყველა"}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {entry.regionId ? (
                            <>
                              <MapPin className="w-3.5 h-3.5 text-violet-500" />
                              <span className="text-violet-700 text-xs font-medium">{entry.regionName}</span>
                            </>
                          ) : (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">ეროვნული</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <span className="font-semibold text-foreground">
                            ₾{entry.minPrice} – ₾{entry.maxPrice}
                          </span>
                          <span className="text-muted-foreground text-xs ml-1.5">/ {entry.unit}</span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-muted-foreground">საშ. ₾{entry.avgPrice}</span>
                            <PriceBar min={entry.minPrice} avg={entry.avgPrice} max={entry.maxPrice} />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">{entry.dataSource ?? "—"}</span>
                        {entry.notes && (
                          <p className="text-xs text-muted-foreground/70 mt-0.5 truncate max-w-[120px]">{entry.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(entry.updatedAt), "dd.MM.yy")}
                        </span>
                        {entry.validUntil && new Date(entry.validUntil) < new Date() && (
                          <span className="block text-xs text-amber-600 mt-0.5">ვადა გასულია</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => setEditEntry(entry)}
                            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                            title="რედაქტირება"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`წაშალოთ ჩანაწერი?`)) deleteMutation.mutate(entry.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-50 transition-colors text-muted-foreground hover:text-red-600"
                            title="წაშლა"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Info note */}
        <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">საბაზრო ფასების შესახებ</p>
            <p className="text-blue-700 mt-0.5 text-xs">
              ეს ფასები გამოიყენება როგორც სარეფერენციო მაჩვენებელი განცხადებების გვერდზე.
              გთხოვთ, პერიოდულად განაახლოთ ბაზრის მონაცემები რეალური ინფორმაციის შესანარჩუნებლად.
              ყველა ფასი ნაჩვენებია ინდიკატური მიზნებისათვის.
            </p>
          </div>
        </div>
      </div>

      {/* Modal */}
      {editEntry !== null && data && (
        <PriceModal
          entry={editEntry === "new" ? undefined : editEntry}
          catalog={data}
          onClose={() => setEditEntry(null)}
          onSave={(form) => handleSave(form, editEntry === "new" ? undefined : (editEntry as PriceEntry).id)}
        />
      )}
    </AdminLayout>
  );
}
