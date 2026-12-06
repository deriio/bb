import { useEffect, useState } from "react";
import { Button } from "@bb/shared-ui/button";
import { Input } from "@bb/shared-ui/input";
import { cn } from "@bb/shared-ui/lib/utils";
import { invalidateSystemConfig } from "@/hooks/cache-owners/system-cache-effects";
import { appQueryClient } from "@/lib/app-query-client";

type WhisperApiProvider = "groq" | "openai" | "custom";

interface WhisperApiPublicConfig {
  configured: boolean;
  provider: WhisperApiProvider;
  baseUrl: string;
  model: string;
  language: string;
  keyPreview: string | null;
}

const PROVIDER_DEFAULTS: Record<
  WhisperApiProvider,
  { label: string; baseUrl: string; model: string }
> = {
  groq: {
    label: "Groq Whisper",
    baseUrl: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo",
  },
  openai: {
    label: "OpenAI Whisper",
    baseUrl: "https://api.openai.com/v1/audio/transcriptions",
    model: "whisper-1",
  },
  custom: {
    label: "Свой URL",
    baseUrl: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo",
  },
};

async function putWhisperApiConfig(
  payload: Record<string, unknown>,
): Promise<WhisperApiPublicConfig> {
  const response = await fetch("/api/system/voice/whisper-api", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as WhisperApiPublicConfig;
}

export function WhisperApiSettingsCard() {
  const [provider, setProvider] = useState<WhisperApiProvider>("groq");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(PROVIDER_DEFAULTS.groq.baseUrl);
  const [model, setModel] = useState(PROVIDER_DEFAULTS.groq.model);
  const [language, setLanguage] = useState("ru");
  const [configured, setConfigured] = useState(false);
  const [keyPreview, setKeyPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/system/voice/whisper-api")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WhisperApiPublicConfig | null) => {
        if (!active || !data) return;
        setConfigured(data.configured);
        setKeyPreview(data.keyPreview);
        setProvider(data.provider);
        setBaseUrl(data.baseUrl);
        setModel(data.model);
        setLanguage(data.language || "ru");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleProviderSelect = (next: WhisperApiProvider) => {
    setProvider(next);
    if (next !== "custom") {
      setBaseUrl(PROVIDER_DEFAULTS[next].baseUrl);
      setModel(PROVIDER_DEFAULTS[next].model);
    }
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    const trimmedKey = apiKey.trim();
    if (!configured && trimmedKey.length === 0) {
      setErrorMessage("Вставьте API-ключ (например, gsk_... для Groq)");
      return;
    }
    const payload: Record<string, unknown> = {
      provider,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      language: language.trim(),
    };
    if (trimmedKey.length > 0) {
      payload.apiKey = trimmedKey;
    }
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const data = await putWhisperApiConfig(payload);
      setConfigured(data.configured);
      setKeyPreview(data.keyPreview);
      setApiKey("");
      setStatusMessage("Сохранено · распознавание голоса активно");
      invalidateSystemConfig({ queryClient: appQueryClient });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось сохранить ключ",
      );
    }
    setIsSaving(false);
  };

  const handleClear = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const data = await putWhisperApiConfig({ clear: true });
      setConfigured(data.configured);
      setKeyPreview(data.keyPreview);
      setApiKey("");
      setStatusMessage("Ключ удалён");
      invalidateSystemConfig({ queryClient: appQueryClient });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось удалить ключ",
      );
    }
    setIsSaving(false);
  };

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-border bg-surface-raised/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-foreground">
            Облачный Whisper по API-ключу (Groq / OpenAI)
          </div>
          <p className="text-[11px] text-muted-foreground">
            Без установки локальных моделей — быстрое распознавание через Groq Whisper или любой OpenAI-совместимый API.
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium",
            configured
              ? "bg-success/15 text-success"
              : "bg-secondary text-muted-foreground",
          )}
        >
          {configured ? `Активен · ${keyPreview ?? "ключ"}` : "Не настроен"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["groq", "openai", "custom"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => handleProviderSelect(item)}
            className={cn(
              "h-7 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors",
              provider === item
                ? "border-primary/50 bg-primary/15 text-primary"
                : "border-border bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
            )}
          >
            {PROVIDER_DEFAULTS[item].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">API-ключ</span>
          <Input
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={
              configured
                ? `Сохранён (${keyPreview ?? "••••"}) — введите новый для замены`
                : provider === "groq"
                  ? "gsk_..."
                  : "sk-..."
            }
            className="h-8 text-xs"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Модель</span>
            <Input
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="whisper-large-v3-turbo"
              className="h-8 text-xs"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Язык (опц.)</span>
            <Input
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              placeholder="ru"
              className="h-8 text-xs"
            />
          </label>
        </div>
      </div>

      {provider === "custom" ? (
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">Endpoint URL</span>
          <Input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.groq.com/openai/v1/audio/transcriptions"
            className="h-8 text-xs"
          />
        </label>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={() => void handleSave()}
        >
          {isSaving ? "Сохранение..." : "Сохранить"}
        </Button>
        {configured ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isSaving}
            onClick={() => void handleClear()}
          >
            Удалить ключ
          </Button>
        ) : null}
        {statusMessage ? (
          <span className="text-xs text-success">{statusMessage}</span>
        ) : null}
        {errorMessage ? (
          <span role="alert" className="text-xs text-destructive-text">
            {errorMessage}
          </span>
        ) : null}
      </div>
    </div>
  );
}
