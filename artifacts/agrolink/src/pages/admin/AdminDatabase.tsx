import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import { Database, Search, RefreshCw, ChevronLeft, ChevronRight, Edit3, Trash2, Plus, X, Check, Table } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TableInfo { name: string; count: number }
interface ColumnInfo { name: string; type: string }
interface TableData { rows: Record<string, unknown>[]; columns: ColumnInfo[]; total: number; page: number; limit: number }

function truncate(v: unknown, max = 60): string {
  if (v === null || v === undefined) return "NULL";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > max ? s.slice(0, max) + "…" : s;
}

function CellEditor({ value, onSave, onCancel }: { value: unknown; onSave: (v: string) => void; onCancel: () => void }) {
  const [val, setVal] = useState(value === null ? "" : String(value));
  return (
    <div className="flex items-center gap-1">
      <input autoFocus value={val} onChange={e => setVal(e.target.value)}
        className="border border-primary rounded px-2 py-0.5 text-xs w-32 bg-background focus:outline-none"
        onKeyDown={e => { if (e.key === "Enter") onSave(val); if (e.key === "Escape") onCancel(); }}
      />
      <button onClick={() => onSave(val)} className="p-1 rounded hover:bg-green-100 text-green-700"><Check className="w-3 h-3" /></button>
      <button onClick={onCancel} className="p-1 rounded hover:bg-muted"><X className="w-3 h-3" /></button>
    </div>
  );
}

export default function AdminDatabase() {
  const { toast } = useToast();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const [tables, setTables] = useState<TableInfo[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [tableData, setTableData] = useState<TableData | null>(null);
  const [tableLoading, setTableLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editingCell, setEditingCell] = useState<{ rowIdx: number; col: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [addRowJson, setAddRowJson] = useState("");
  const [showAddRow, setShowAddRow] = useState(false);

  const loadTables = async () => {
    setTablesLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/database/tables`, { credentials: "include" });
      if (r.ok) setTables(await r.json().then(d => d.tables));
    } catch { toast({ title: "ტაბლების ჩატვირთვა ვერ მოხერხდა", variant: "destructive" }); }
    finally { setTablesLoading(false); }
  };

  const loadTableData = async (tableName: string, pg = 1, q = "") => {
    setTableLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pg), limit: "50" });
      if (q) params.set("search", q);
      const r = await fetch(`${base}/api/admin/database/tables/${tableName}?${params}`, { credentials: "include" });
      if (r.ok) setTableData(await r.json());
      else {
        const err = await r.json().catch(() => ({}));
        toast({ title: err.error ?? "შეცდომა", variant: "destructive" });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setTableLoading(false); }
  };

  useEffect(() => { loadTables(); }, []);

  const selectTable = (name: string) => {
    setSelectedTable(name);
    setPage(1);
    setSearch("");
    setTableData(null);
    setEditingCell(null);
    setShowAddRow(false);
    loadTableData(name, 1, "");
  };

  const handleSearch = (q: string) => {
    setSearch(q);
    setPage(1);
    if (selectedTable) loadTableData(selectedTable, 1, q);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    if (selectedTable) loadTableData(selectedTable, newPage, search);
  };

  const saveCell = async (rowIdx: number, col: string, newVal: string) => {
    if (!selectedTable || !tableData) return;
    const row = tableData.rows[rowIdx];
    const id = row["id"] as string;
    if (!id) { toast({ title: "ID სვეტი ვერ მოიძებნა", variant: "destructive" }); setEditingCell(null); return; }
    try {
      const r = await fetch(`${base}/api/admin/database/tables/${selectedTable}/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [col]: newVal === "" ? null : newVal }),
      });
      if (r.ok) {
        setTableData(prev => {
          if (!prev) return prev;
          const newRows = [...prev.rows];
          newRows[rowIdx] = { ...newRows[rowIdx], [col]: newVal === "" ? null : newVal };
          return { ...prev, rows: newRows };
        });
        toast({ title: "ჩანაწერი განახლდა" });
      } else {
        const err = await r.json().catch(() => ({}));
        toast({ title: err.error ?? "შეცდომა", variant: "destructive" });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setEditingCell(null); }
  };

  const deleteRow = async (id: string) => {
    if (!selectedTable) return;
    try {
      const r = await fetch(`${base}/api/admin/database/tables/${selectedTable}/${id}`, {
        method: "DELETE", credentials: "include",
      });
      if (r.ok) {
        setTableData(prev => prev ? { ...prev, rows: prev.rows.filter(row => row["id"] !== id), total: prev.total - 1 } : prev);
        toast({ title: "ჩანაწერი წაიშალა" });
      } else {
        const err = await r.json().catch(() => ({}));
        toast({ title: err.error ?? "წაშლა ვერ მოხერხდა", variant: "destructive" });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setDeleteConfirm(null); }
  };

  const totalPages = tableData ? Math.ceil(tableData.total / tableData.limit) : 0;
  const editableCols = (tableData?.columns ?? []).filter(c => !["id", "created_at"].includes(c.name));

  return (
    <AdminLayout title="მონაცემთა ბაზა">
      <div className="flex gap-4 h-[calc(100vh-120px)]">
        {/* Table list sidebar */}
        <div className="w-52 shrink-0 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">ტაბელები</p>
            <button onClick={loadTables} className="p-1 rounded hover:bg-muted">
              <RefreshCw className={`w-3.5 h-3.5 ${tablesLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-0.5">
            {tablesLoading ? (
              Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-8 bg-muted rounded-lg animate-pulse" />)
            ) : tables.map(t => (
              <button
                key={t.name}
                onClick={() => selectTable(t.name)}
                className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all flex items-center justify-between gap-2 ${selectedTable === t.name ? "bg-primary text-primary-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Table className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate text-xs">{t.name}</span>
                </div>
                {t.count >= 0 && (
                  <span className={`text-xs shrink-0 ${selectedTable === t.name ? "opacity-80" : "text-muted-foreground"}`}>{t.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Data panel */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          {selectedTable ? (
            <>
              {/* Toolbar */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={e => handleSearch(e.target.value)}
                    placeholder="ძებნა..."
                    className="w-full pl-9 pr-3 py-2 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <button onClick={() => selectedTable && loadTableData(selectedTable, page, search)}
                  className="p-2 rounded-xl border border-border hover:bg-muted">
                  <RefreshCw className={`w-4 h-4 ${tableLoading ? "animate-spin" : ""}`} />
                </button>
                {tableData && (
                  <span className="text-sm text-muted-foreground ml-2">სულ: {tableData.total}</span>
                )}
              </div>

              {/* Table */}
              {tableLoading ? (
                <div className="flex-1 bg-muted rounded-2xl animate-pulse" />
              ) : tableData ? (
                <>
                  <div className="flex-1 overflow-auto rounded-xl border border-border bg-card">
                    <table className="w-full text-xs border-collapse">
                      <thead className="sticky top-0 bg-muted z-10">
                        <tr>
                          <th className="px-2 py-2 text-left font-medium text-muted-foreground w-16 border-b border-border">ჩასწ.</th>
                          {tableData.columns.map(col => (
                            <th key={col.name} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap border-b border-border">
                              <div>{col.name}</div>
                              <div className="text-muted-foreground/60 font-normal">{col.type}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tableData.rows.map((row, rowIdx) => {
                          const rowId = row["id"] as string | undefined;
                          return (
                            <tr key={rowIdx} className="border-b border-border/50 hover:bg-muted/30 group">
                              <td className="px-2 py-1.5 w-16">
                                <div className="flex gap-1">
                                  {deleteConfirm === rowId ? (
                                    <>
                                      <button onClick={() => rowId && deleteRow(rowId)}
                                        className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200">
                                        <Check className="w-3 h-3" />
                                      </button>
                                      <button onClick={() => setDeleteConfirm(null)}
                                        className="p-1 rounded hover:bg-muted">
                                        <X className="w-3 h-3" />
                                      </button>
                                    </>
                                  ) : (
                                    <button onClick={() => rowId && setDeleteConfirm(rowId)}
                                      className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-50 text-red-500 transition-all">
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              {tableData.columns.map(col => {
                                const isEditing = editingCell?.rowIdx === rowIdx && editingCell?.col === col.name;
                                const isEditableCol = col.name !== "id" && col.name !== "created_at";
                                return (
                                  <td key={col.name} className="px-3 py-1.5 align-middle">
                                    {isEditing ? (
                                      <CellEditor
                                        value={row[col.name]}
                                        onSave={v => saveCell(rowIdx, col.name, v)}
                                        onCancel={() => setEditingCell(null)}
                                      />
                                    ) : (
                                      <div className="flex items-center gap-1 group/cell">
                                        <span className={`font-mono ${row[col.name] === null ? "text-muted-foreground italic" : ""}`}>
                                          {truncate(row[col.name])}
                                        </span>
                                        {isEditableCol && (
                                          <button
                                            onClick={() => setEditingCell({ rowIdx, col: col.name })}
                                            className="opacity-0 group-hover/cell:opacity-100 p-0.5 rounded hover:bg-muted ml-1"
                                          >
                                            <Edit3 className="w-3 h-3 text-muted-foreground" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {tableData.rows.length === 0 && (
                      <div className="py-12 text-center text-muted-foreground text-sm">ჩანაწერი ვერ მოიძებნა</div>
                    )}
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between shrink-0">
                    <p className="text-xs text-muted-foreground">
                      {(tableData.page - 1) * tableData.limit + 1}–{Math.min(tableData.page * tableData.limit, tableData.total)} სულ {tableData.total}-დან
                    </p>
                    <div className="flex items-center gap-1">
                      <button disabled={page === 1} onClick={() => handlePageChange(page - 1)}
                        className="p-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40">
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-sm px-2">{page} / {totalPages}</span>
                      <button disabled={page >= totalPages} onClick={() => handlePageChange(page + 1)}
                        className="p-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center">
                <Database className="w-6 h-6 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold">ტაბელის სანახავად</p>
                <p className="text-sm text-muted-foreground">მარცხნიდან აირჩიეთ ტაბელი</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
