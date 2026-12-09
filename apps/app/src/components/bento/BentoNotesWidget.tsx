import { useCallback, useEffect, useRef, useState } from "react";
import { useAtom } from "jotai";
import {
  BENTO_NOTES_ITEM_TEXT_MAX_LENGTH,
  BENTO_NOTES_MAX_ITEMS,
  BENTO_NOTES_TEXT_MAX_LENGTH,
} from "@bb/domain/bento";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  createLastKnownLocalStorageStore,
  createMigratingLegacyStore,
} from "@/lib/bento/stage-atoms";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export interface BentoChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface BentoScopeNotesState {
  mode: "checklist" | "note";
  noteText: string;
  items: BentoChecklistItem[];
}

const NOTE_SYNC_DEBOUNCE_MS = 450;

const DEFAULT_NOTES_STATE: BentoScopeNotesState = {
  mode: "checklist",
  noteText: "",
  items: [],
};

function parseBentoNotesMap(
  raw: unknown,
): Record<string, BentoScopeNotesState> | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const result: Record<string, BentoScopeNotesState> = {};
  for (const [scopeKey, entry] of Object.entries(raw)) {
    if (!scopeKey || typeof entry !== "object" || entry === null) continue;
    const candidate = entry as {
      mode?: unknown;
      noteText?: unknown;
      items?: unknown;
    };
    const items = Array.isArray(candidate.items)
      ? candidate.items.filter(
          (item): item is BentoChecklistItem =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as BentoChecklistItem).id === "string" &&
            typeof (item as BentoChecklistItem).text === "string" &&
            (item as BentoChecklistItem).text.length > 0 &&
            typeof (item as BentoChecklistItem).done === "boolean",
        )
      : [];
    result[scopeKey] = {
      mode: candidate.mode === "note" ? "note" : "checklist",
      noteText: typeof candidate.noteText === "string" ? candidate.noteText : "",
      items,
    };
  }
  return result;
}

export const bentoNotesAtom = createSyncedPreferenceAtom(
  "bento.notes",
  createLastKnownLocalStorageStore<Record<string, BentoScopeNotesState>>(
    "bb.bento.notes.v1",
    parseBentoNotesMap,
  ),
  createMigratingLegacyStore<Record<string, BentoScopeNotesState>>(
    "bb.bento.notes.v1",
    parseBentoNotesMap,
  ),
);

export interface BentoNotesWidgetProps {
  scopeKey: string;
}

export function BentoNotesWidget({ scopeKey }: BentoNotesWidgetProps) {
  const [notesByScope, setNotesByScope] = useAtom(bentoNotesAtom);
  const [draft, setDraft] = useState("");

  const state = notesByScope[scopeKey] ?? DEFAULT_NOTES_STATE;
  const [noteDraft, setNoteDraft] = useState(state.noteText);
  const pendingNoteRef = useRef<{ scopeKey: string; text: string } | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushPendingNote = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingNoteRef.current;
    if (pending === null) return;
    pendingNoteRef.current = null;
    setNotesByScope((current) => {
      const target = current[pending.scopeKey] ?? DEFAULT_NOTES_STATE;
      if (target.noteText === pending.text) return current;
      return {
        ...current,
        [pending.scopeKey]: {
          ...target,
          noteText: pending.text,
        },
      };
    });
  }, [setNotesByScope]);

  useEffect(() => {
    if (pendingNoteRef.current === null) {
      setNoteDraft(state.noteText);
    }
  }, [scopeKey, state.noteText]);

  useEffect(() => {
    return () => {
      flushPendingNote();
    };
  }, [scopeKey, flushPendingNote]);

  const updateState = (
    updater: (current: BentoScopeNotesState) => BentoScopeNotesState,
  ) => {
    setNotesByScope((current) => ({
      ...current,
      [scopeKey]: updater(current[scopeKey] ?? DEFAULT_NOTES_STATE),
    }));
  };

  const handleNoteTextChange = (nextRaw: string) => {
    const bounded = nextRaw.slice(0, BENTO_NOTES_TEXT_MAX_LENGTH);
    setNoteDraft(bounded);
    pendingNoteRef.current = { scopeKey, text: bounded };
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      flushPendingNote();
    }, NOTE_SYNC_DEBOUNCE_MS);
  };

  const isChecklistFull = state.items.length >= BENTO_NOTES_MAX_ITEMS;

  const handleAddItem = () => {
    if (isChecklistFull) return;
    const trimmed = draft.trim().slice(0, BENTO_NOTES_ITEM_TEXT_MAX_LENGTH);
    if (!trimmed) return;
    updateState((current) => {
      if (current.items.length >= BENTO_NOTES_MAX_ITEMS) return current;
      return {
        ...current,
        items: [
          ...current.items,
          {
            id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            text: trimmed,
            done: false,
          },
        ],
      };
    });
    setDraft("");
  };

  const handleToggleItem = (itemId: string) => {
    updateState((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      ),
    }));
  };

  const handleRemoveItem = (itemId: string) => {
    updateState((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== itemId),
    }));
  };

  const doneCount = state.items.filter((item) => item.done).length;

  return (
    <div
      data-testid={`bento-notes-${scopeKey}`}
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-md bg-secondary/55 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => {
              flushPendingNote();
              updateState((c) => ({ ...c, mode: "checklist" }));
            }}
            className={cn(
              "cursor-pointer rounded px-2 py-0.5 transition-colors",
              state.mode === "checklist"
                ? "bg-surface-raised text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Чеклист
          </button>
          <button
            type="button"
            onClick={() => {
              flushPendingNote();
              updateState((c) => ({ ...c, mode: "note" }));
            }}
            className={cn(
              "cursor-pointer rounded px-2 py-0.5 transition-colors",
              state.mode === "note"
                ? "bg-surface-raised text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Заметка
          </button>
        </div>
        {state.mode === "checklist" && state.items.length > 0 ? (
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {doneCount}/{state.items.length}
          </span>
        ) : null}
      </div>

      {state.mode === "note" ? (
        <textarea
          value={noteDraft}
          maxLength={BENTO_NOTES_TEXT_MAX_LENGTH}
          onChange={(event) => handleNoteTextChange(event.target.value)}
          onBlur={flushPendingNote}
          placeholder="Идеи, ссылки, заметки по проекту..."
          className="min-h-0 flex-1 resize-none rounded-lg border border-border/60 bg-background/40 p-2.5 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
        />
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {state.items.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                Добавьте фокус-задачи на сегодня
              </p>
            ) : (
              <ul className="space-y-1 pr-0.5">
                {state.items.map((item) => (
                  <li
                    key={item.id}
                    className="group/item flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-state-hover"
                  >
                    <button
                      type="button"
                      aria-pressed={item.done}
                      onClick={() => handleToggleItem(item.id)}
                      className={cn(
                        "bb-bento-pressable flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors",
                        item.done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background/60 hover:border-primary/60",
                      )}
                    >
                      {item.done ? (
                        <Icon
                          name="Check"
                          className="size-2.5"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-xs",
                        item.done
                          ? "text-muted-foreground line-through"
                          : "text-foreground",
                      )}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      aria-label="Удалить пункт"
                      onClick={() => handleRemoveItem(item.id)}
                      className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity group-hover/item:opacity-100 hover:text-destructive-text focus-visible:opacity-100"
                    >
                      <Icon name="X" className="size-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <input
              type="text"
              value={draft}
              disabled={isChecklistFull}
              maxLength={BENTO_NOTES_ITEM_TEXT_MAX_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (isNonImeKey(event, "Enter")) {
                  event.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder={
                isChecklistFull
                  ? `Достигнут лимит (${BENTO_NOTES_MAX_ITEMS})`
                  : "Новая задача..."
              }
              className="h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-background/50 px-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none disabled:opacity-50"
            />
            <button
              type="button"
              disabled={isChecklistFull || draft.trim().length === 0}
              onClick={handleAddItem}
              aria-label={
                isChecklistFull
                  ? `Достигнут лимит ${BENTO_NOTES_MAX_ITEMS} пунктов`
                  : "Добавить задачу"
              }
              className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40"
            >
              <Icon name="Plus" className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
