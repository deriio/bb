import { useEffect, useRef, useState } from "react";
import { Icon } from "@bb/shared-ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";

type QuickInboxPriority = "urgent" | "high" | "medium" | "low";

const PRIORITY_OPTIONS: Array<{
  value: QuickInboxPriority;
  label: string;
}> = [
  { value: "urgent", label: "Срочно" },
  { value: "high", label: "Важно" },
  { value: "medium", label: "Обычно" },
  { value: "low", label: "Мелочь" },
];

export function BentoQuickInboxPopover({
  activeProjectId,
}: {
  activeProjectId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<QuickInboxPriority>("medium");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "i"
      ) {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    await callPluginRpc(fetch, "tasks", "quickInboxCreate", {
      bbProjectId: activeProjectId,
      title: trimmed,
      description: "",
      priority,
    })
      .then((res) => {
        const result = res as { task?: { key?: string } };
        setTitle("");
        setFeedback(`Добавлено ${result.task?.key ?? "в бэклог"}`);
        setSubmitting(false);
        setTimeout(() => {
          setFeedback(null);
          setOpen(false);
        }, 900);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Не удалось создать задачу",
        );
        setSubmitting(false);
      });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="bento-quick-inbox-trigger"
          title="Быстрый инбокс идей и багов (⌘⇧I)"
          className={cn(
            "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium",
            open
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
          )}
        >
          <Icon name="Plus" className="size-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Идея</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        className="bb-bento-popover w-80 p-3"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="bb-bento-kicker">Быстрый инбокс в бэклог</span>
            <span className="text-[10px] text-muted-foreground">⌘⇧I</span>
          </div>
          <input
            ref={inputRef}
            type="text"
            data-testid="bento-quick-inbox-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Идея, баг или заметка на потом…"
            className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          <div className="flex items-center justify-between gap-1">
            {PRIORITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPriority(option.value)}
                className={cn(
                  "flex-1 cursor-pointer rounded px-1.5 py-1 text-[11px] font-medium transition-colors",
                  priority === option.value
                    ? "bg-primary/15 text-primary"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {error ? (
            <div className="text-[11px] text-destructive">{error}</div>
          ) : null}
          {feedback ? (
            <div className="text-[11px] font-medium text-success">
              {feedback}
            </div>
          ) : null}
          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="bento-quick-inbox-submit"
              disabled={submitting || title.trim().length === 0}
              className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Сохранение…" : "В бэклог"}
            </button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
