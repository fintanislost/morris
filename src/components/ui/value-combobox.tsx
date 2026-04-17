"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";

type Suggestion = { value: string; count: number; score?: number };

export type ValueComboboxProps = {
  /** Canonical field name — keys the /api/suggest request. */
  field: string;
  /** Form field name — used on the underlying input for submission. */
  name: string;
  /** Optional HTML id. Auto-generated if not provided. */
  id?: string;
  /** Initial text value. */
  defaultValue?: string;
  /** Input placeholder. */
  placeholder?: string;
  /** className for the wrapping `<div>` (positioning, layout, etc.). */
  className?: string;
  /** className merged onto the inner `<input>` (typography, etc.). */
  inputClassName?: string;
  /** Allow free text when no suggestion matches exactly. Default: true. */
  allowCustom?: boolean;
};

/**
 * A text input with a searchable dropdown of suggested values fetched from
 * `/api/suggest?field=…&q=…`. Accepts any free-text value the user types;
 * if it doesn't match an existing suggestion exactly, the dropdown surfaces
 * an "Add '<typed>'" action as a cue that a new value is being created.
 *
 * Submits through a plain `<input>` so regular `<form>` serialization works.
 */
export function ValueCombobox({
  field,
  name,
  id,
  defaultValue = "",
  placeholder,
  className,
  inputClassName,
  allowCustom = true,
}: ValueComboboxProps) {
  const autoId = useId();
  const inputId = id ?? `cb-${autoId}`;
  const listboxId = `${inputId}-listbox`;

  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  // Highlight is mirrored into a ref so keyboard handlers always see the
  // latest index even when two key events fire before React re-renders.
  const [highlight, setHighlightState] = useState(-1);
  const highlightRef = useRef(-1);
  const setHighlight = useCallback((h: number) => {
    highlightRef.current = h;
    setHighlightState(h);
  }, []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fetchSeq = useRef(0);

  // Fetch (debounced) whenever the query changes while the dropdown is open.
  useEffect(() => {
    if (!open) return;
    const seq = ++fetchSeq.current;
    const timer = setTimeout(() => {
      void fetch(
        `/api/suggest?field=${encodeURIComponent(field)}&q=${encodeURIComponent(value)}`,
      )
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((data: { suggestions?: Suggestion[] }) => {
          if (fetchSeq.current !== seq) return; // stale
          setSuggestions(data.suggestions ?? []);
          setHighlight(-1);
        })
        .catch(() => {
          if (fetchSeq.current === seq) setSuggestions([]);
        });
    }, 120);
    return () => clearTimeout(timer);
  }, [field, value, open]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const trimmed = value.trim();
  const exactMatch = useMemo(
    () =>
      suggestions.some((s) => s.value.toLowerCase() === trimmed.toLowerCase()),
    [suggestions, trimmed],
  );
  const showCreate = allowCustom && trimmed.length > 0 && !exactMatch;

  // Flat list of rows for keyboard nav: existing suggestions + optional "create".
  const rows = useMemo(() => {
    const out: Array<{ kind: "suggest" | "create"; value: string; count?: number }> =
      suggestions.map((s) => ({ kind: "suggest", value: s.value, count: s.count }));
    if (showCreate) out.push({ kind: "create", value: trimmed });
    return out;
  }, [suggestions, showCreate, trimmed]);

  const commit = useCallback(
    (v: string) => {
      setValue(v);
      setOpen(false);
      setHighlight(-1);
    },
    [setHighlight],
  );

  function handleKey(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rows.length === 0) return;
      const next = highlightRef.current >= rows.length - 1
        ? 0
        : highlightRef.current + 1;
      setHighlight(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length === 0) return;
      const next = highlightRef.current <= 0
        ? rows.length - 1
        : highlightRef.current - 1;
      setHighlight(next);
    } else if (e.key === "Enter") {
      const h = highlightRef.current;
      if (h >= 0 && h < rows.length) {
        e.preventDefault();
        commit(rows[h].value);
      } else if (showCreate) {
        e.preventDefault();
        commit(trimmed);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <input
        ref={inputRef}
        id={inputId}
        name={name}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          highlight >= 0 ? `${inputId}-opt-${highlight}` : undefined
        }
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKey}
        className={cn(
          "input-base flex h-10 w-full rounded-lg bg-warm-white px-3.5 py-2 text-sm text-espresso shadow-sm placeholder:text-stone focus-visible:outline-none",
          inputClassName,
        )}
      />
      {open && rows.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1 w-full max-h-64 overflow-auto rounded-lg border border-linen bg-warm-white shadow-lg"
        >
          {rows.map((row, i) => {
            const isHighlight = i === highlight;
            if (row.kind === "create") {
              return (
                <li
                  key={`__create__`}
                  id={`${inputId}-opt-${i}`}
                  role="option"
                  aria-selected={isHighlight}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commit(row.value);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 text-sm cursor-pointer border-t border-linen",
                    isHighlight ? "bg-linen text-espresso" : "text-walnut",
                  )}
                >
                  <span aria-hidden="true" className="text-terracotta">+</span>
                  <span>
                    Add <strong>&ldquo;{row.value}&rdquo;</strong>
                  </span>
                </li>
              );
            }
            return (
              <li
                key={`${row.value}-${i}`}
                id={`${inputId}-opt-${i}`}
                role="option"
                aria-selected={isHighlight}
                onMouseDown={(e) => {
                  e.preventDefault();
                  commit(row.value);
                }}
                onMouseEnter={() => setHighlight(i)}
                className={cn(
                  "flex items-center justify-between gap-2 px-3 py-2 text-sm cursor-pointer",
                  isHighlight ? "bg-linen text-espresso" : "text-espresso",
                )}
              >
                <span className="truncate">{row.value}</span>
                {typeof row.count === "number" && (
                  <span className="text-xs text-stone shrink-0">
                    {row.count} {row.count === 1 ? "item" : "items"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
