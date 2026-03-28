import { useState, useRef, useEffect } from "react";
import { Check, ChevronDown, X, Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface Option {
  value: string;
  label: string;
}

interface SearchableMultiSelectProps {
  options: Option[];
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  maxItems?: number;
  disabled?: boolean;
  className?: string;
}

export function SearchableMultiSelect({
  options,
  value,
  onChange,
  placeholder = "აირჩიეთ...",
  searchPlaceholder = "ძიება...",
  disabled = false,
  className,
}: SearchableMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase())
  );

  function toggle(val: string) {
    if (value.includes(val)) {
      onChange(value.filter(v => v !== val));
    } else {
      onChange([...value, val]);
    }
  }

  function remove(val: string, e: React.MouseEvent) {
    e.stopPropagation();
    onChange(value.filter(v => v !== val));
  }

  const selectedOptions = options.filter(o => value.includes(o.value));

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(p => !p)}
        className={cn(
          "w-full min-h-[3rem] flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl border border-input bg-background text-sm shadow-sm transition-colors text-left",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary",
          open && "border-primary ring-2 ring-primary/20",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        {selectedOptions.length === 0 && (
          <span className="text-muted-foreground flex-1">{placeholder}</span>
        )}
        {selectedOptions.map(opt => (
          <span
            key={opt.value}
            className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-medium rounded-md px-2 py-1"
          >
            {opt.label}
            <span
              role="button"
              aria-label={`Remove ${opt.label}`}
              tabIndex={0}
              onClick={(e) => remove(opt.value, e)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(value.filter(v => v !== opt.value)); } }}
              className="hover:text-primary/70 ml-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </span>
          </span>
        ))}
        <ChevronDown className={cn(
          "w-4 h-4 text-muted-foreground ml-auto shrink-0 transition-transform",
          open && "rotate-180"
        )} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-popover border border-border rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-muted/50">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-4 py-3 text-sm text-muted-foreground">შედეგი ვერ მოიძებნა</li>
            )}
            {filtered.map(opt => {
              const selected = value.includes(opt.value);
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    onClick={() => toggle(opt.value)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted transition-colors text-left",
                      selected && "bg-primary/5 text-primary font-medium"
                    )}
                  >
                    <span className={cn(
                      "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                      selected ? "bg-primary border-primary" : "border-input"
                    )}>
                      {selected && <Check className="w-3 h-3 text-white" />}
                    </span>
                    {opt.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
