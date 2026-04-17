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

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  id?: string;
  className?: string;
  /**
   * When set, the component fetches tag suggestions from
   * `/api/suggest?field=<suggestField>` and renders an ARIA listbox of matches
   * below the input as the user types. When not set, the component behaves
   * exactly like a plain chip-managing tag input (no network, no dropdown).
   */
  suggestField?: string;
}

export function TagInput({
  value,
  onChange,
  placeholder = "Type and press Enter...",
  id,
  className,
  suggestField,
}: TagInputProps) {
  const autoId = useId();
  const wrapperDataId = id ?? `tag-input-${autoId}`;
  const listboxId = `${wrapperDataId}-listbox`;

  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  // Highlight is mirrored into a ref so keyboard handlers always see the
  // latest index even when two key events fire before React re-renders.
  const [highlight, setHighlightState] = useState(-1);
  const highlightRef = useRef(-1);
  const setHighlight = useCallback((h: number) => {
    highlightRef.current = h;
    setHighlightState(h);
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fetchSeq = useRef(0);
  // Mirror `value` into a ref so the fetch effect can read the latest
  // applied-tags list without having `value` in its dep array. Including
  // `value` there would re-run the effect on every chip add and is fragile.
  const appliedRef = useRef<string[]>(value);
  useEffect(() => {
    appliedRef.current = value;
  }, [value]);

  function addTag(text: string) {
    const trimmed = text.trim().toLowerCase();
    if (!trimmed) return;
    if (value.includes(trimmed)) {
      setInput("");
      return;
    }
    onChange([...value, trimmed]);
    setInput("");
    setOpen(false);
    setHighlight(-1);
  }

  function removeTag(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  // Fetch (debounced) whenever the query changes while the dropdown is open.
  // Filters out tags already applied to `value` using case-insensitive match.
  useEffect(() => {
    if (!suggestField || !open) return;
    const seq = ++fetchSeq.current;
    const t = setTimeout(() => {
      void fetch(
        `/api/suggest?field=${encodeURIComponent(suggestField)}&q=${encodeURIComponent(input)}`,
      )
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((data: { suggestions?: Suggestion[] }) => {
          if (fetchSeq.current !== seq) return; // stale
          const applied = new Set(
            appliedRef.current.map((v) => v.toLowerCase()),
          );
          setSuggestions(
            (data.suggestions ?? []).filter(
              (s) => !applied.has(s.value.toLowerCase()),
            ),
          );
          setHighlight(-1);
        })
        .catch(() => {
          if (fetchSeq.current === seq) setSuggestions([]);
        });
    }, 120);
    return () => clearTimeout(t);
  }, [suggestField, input, open, setHighlight]);

  // Close the dropdown when the user clicks outside the wrapper.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHighlight(-1);
      }
    }
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open, setHighlight]);

  const trimmedInput = input.trim();
  const suggestionMatchesInput = useMemo(
    () =>
      suggestions.some(
        (s) => s.value.toLowerCase() === trimmedInput.toLowerCase(),
      ),
    [suggestions, trimmedInput],
  );
  const showCreate = Boolean(
    suggestField && open && trimmedInput.length > 0 && !suggestionMatchesInput,
  );

  const rowCount = suggestions.length + (showCreate ? 1 : 0);

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // ArrowDown / ArrowUp only act when suggestions are active.
    if (suggestField && open && e.key === "ArrowDown") {
      e.preventDefault();
      if (rowCount === 0) return;
      const next =
        highlightRef.current >= rowCount - 1 ? 0 : highlightRef.current + 1;
      setHighlight(next);
      return;
    }
    if (suggestField && open && e.key === "ArrowUp") {
      e.preventDefault();
      if (rowCount === 0) return;
      const next =
        highlightRef.current <= 0 ? rowCount - 1 : highlightRef.current - 1;
      setHighlight(next);
      return;
    }
    if (suggestField && open && e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setHighlight(-1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (suggestField && open) {
        const h = highlightRef.current;
        if (h >= 0 && h < suggestions.length) {
          addTag(suggestions[h].value);
          return;
        }
        if (h === suggestions.length && showCreate) {
          addTag(input);
          return;
        }
      }
      // Default behaviour: add the typed text as a chip.
      addTag(input);
    } else if (e.key === "Backspace" && input === "" && value.length > 0) {
      removeTag(value.length - 1);
    }
  }

  return (
    <div
      ref={wrapRef}
      data-tag-input-for={wrapperDataId}
      className={cn(
        "input-base relative flex flex-wrap items-center gap-1.5 rounded-lg bg-warm-white px-2.5 py-2 min-h-[40px] cursor-text",
        className,
      )}
      onClick={() => inputRef.current?.focus()}
    >
      {value.map((tag, i) => (
        <span
          key={`${tag}-${i}`}
          className="inline-flex items-center gap-1 rounded-md bg-linen px-2 py-0.5 text-sm text-walnut"
        >
          {tag}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeTag(i);
            }}
            className="ml-0.5 text-stone hover:text-terracotta transition-colors cursor-pointer"
            aria-label={`Remove ${tag}`}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          // Reset highlight synchronously on each keystroke. Otherwise a
          // stale index (e.g. highlight=3 while a shorter, post-debounce
          // list lands) can cause Enter to fall through to the raw typed
          // text instead of the user's intended selection.
          setHighlight(-1);
          if (suggestField) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (suggestField) setOpen(true);
        }}
        onBlur={() => {
          // Commit the current input on blur for the legacy (no-suggestField)
          // path — the `e2e/tag-input.spec.ts` "blur commits current input as
          // a tag" test depends on this. When `suggestField` is set, blur-
          // commit is surprising: a user who reads the suggestions and clicks
          // away would get their partial text committed as an unwanted chip.
          // Option clicks still work because `onMouseDown` calls
          // `e.preventDefault()` and keeps the input focused.
          if (!suggestField) addTag(input);
        }}
        {...(suggestField
          ? {
              role: "combobox" as const,
              "aria-expanded": open,
              "aria-controls": listboxId,
              "aria-autocomplete": "list" as const,
              "aria-activedescendant":
                highlight >= 0 ? `${wrapperDataId}-opt-${highlight}` : undefined,
            }
          : {})}
        placeholder={value.length === 0 ? placeholder : ""}
        className="flex-1 min-w-[100px] bg-transparent text-sm text-espresso outline-none placeholder:text-stone"
      />
      {suggestField &&
        open &&
        (suggestions.length > 0 || trimmedInput.length > 0) && (
          <ul
            id={listboxId}
            role="listbox"
            className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-lg border border-linen bg-warm-white shadow-lg"
          >
            {suggestions.map((s, i) => {
              const isHighlight = i === highlight;
              return (
                <li
                  key={`${s.value}-${i}`}
                  id={`${wrapperDataId}-opt-${i}`}
                  role="option"
                  aria-selected={isHighlight}
                  aria-label={s.value}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addTag(s.value);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 text-sm cursor-pointer",
                    isHighlight
                      ? "bg-linen text-espresso"
                      : "text-espresso",
                  )}
                >
                  <span className="truncate">{s.value}</span>
                  <span
                    aria-hidden="true"
                    className="text-xs text-stone shrink-0"
                  >
                    {s.count} {s.count === 1 ? "item" : "items"}
                  </span>
                </li>
              );
            })}
            {showCreate && (
              <li
                key="__create__"
                id={`${wrapperDataId}-opt-${suggestions.length}`}
                role="option"
                aria-selected={highlight === suggestions.length}
                onMouseDown={(e) => {
                  e.preventDefault();
                  addTag(input);
                }}
                onMouseEnter={() => setHighlight(suggestions.length)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 text-sm cursor-pointer border-t border-linen",
                  highlight === suggestions.length
                    ? "bg-linen text-espresso"
                    : "text-walnut",
                )}
              >
                <span aria-hidden="true" className="text-terracotta">
                  +
                </span>
                <span>
                  Add <strong>&ldquo;{trimmedInput}&rdquo;</strong>
                </span>
              </li>
            )}
          </ul>
        )}
    </div>
  );
}
