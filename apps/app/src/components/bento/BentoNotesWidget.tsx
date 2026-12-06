import { useState } from "react";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { cn } from "@bb/shared-ui/lib/utils";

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

const DEFAULT_NOTES_STATE: BentoScopeNotesState = {
  mode: "checklist",
  noteText: "",
  items: [],
};

export const bentoNotesAtom = atomWithStorage<
  Record<string, BentoScopeNotesState>
>("bb.bento.notes.v1", {}, undefined, { getOnInit: true });

export interface BentoNotesWidgetProps {
  scopeKey: string;
}

export function BentoNotesWidget({ scopeKey }: BentoNotesWidgetProps) {
  const [notesByScope, setNotesByScope] = useAtom(bentoNotesAtom);
  const [draft, setDraft] = useState("");

  const state = notesByScope[scopeKey] ?? DEFAULT_NOTES_STATE;

  const updateState = (
    updater: (current: BentoScopeNotesState) => BentoScopeNotesState,
  ) => {
    setNotesByScope((current) => ({
      ...current,
      [scopeKey]: updater(current[scopeKey] ?? DEFAULT_NOTES_STATE),
    }));
  };

  const handleAddItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    updateState((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          text: trimmed,
          done: false,
        },
      ],
    }));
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
            onClick={() => updateState((c) => ({ ...c, mode: "checklist" }))}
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
            onClick={() => updateState((c) => ({ ...c, mode: "note" }))}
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
          value={state.noteText}
          onChange={(event) =>
            updateState((c) => ({ ...c, noteText: event.target.value }))
          }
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
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (isNonImeKey(event, "Enter")) {
                  event.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder="Новая задача..."
              className="h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-background/50 px-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
            />
            <button
              type="button"
              disabled={draft.trim().length === 0}
              onClick={handleAddItem}
              aria-label="Добавить задачу"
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
