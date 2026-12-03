import { useState } from "react";
import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { Textarea } from "@bb/shared-ui/textarea";
import { parseEnvFile, type ParsedEnvEntry } from "@/lib/parse-env-file";

export function MachineEnvironmentImportDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (entries: readonly ParsedEnvEntry[]) => void;
}) {
  const { t, tp } = useTranslation();
  const [text, setText] = useState("");
  const parsed = parseEnvFile(text);
  const close = () => {
    setText("");
    onOpenChange(false);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {t("settings.env.import.title", "Import from .env")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "settings.env.import.description",
              "Paste the contents of a .env file. Existing variables with the same name are replaced; nothing is saved until you save the section.",
            )}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          className="min-h-48 font-mono text-xs"
          aria-label={t(
            "settings.env.import.textareaAria",
            "Environment file contents",
          )}
          placeholder={"DATABASE_URL=postgres://…\nSENTRY_DSN=https://…"}
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <p className="text-xs text-subtle-foreground" role="status">
          {text.trim() === ""
            ? t(
                "settings.env.import.hint",
                "Comments and blank lines are ignored.",
              )
            : tp(
                "settings.env.import.foundCount",
                parsed.entries.length,
                {
                  one: "{count} variable found.",
                  other: "{count} variables found.",
                },
                { count: parsed.entries.length },
              )}
        </p>
        {parsed.errors.length > 0 && (
          <ul role="alert" className="space-y-1 text-xs text-destructive-text">
            {parsed.errors.slice(0, 5).map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button size="sm" variant="ghost" onClick={close}>
            {t("settings.env.import.cancel", "Cancel")}
          </Button>
          <Button
            size="sm"
            disabled={parsed.entries.length === 0 || parsed.errors.length > 0}
            onClick={() => {
              onImport(parsed.entries);
              close();
            }}
          >
            {t("settings.env.import.submit", "Import")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
