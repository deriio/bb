import { useEffect, useState } from "react";
import { Icon } from "@bb/shared-ui/icon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";

interface ProjectMemoryData {
  projectId: string;
  hasDirectory: boolean;
  rootPath: string | null;
  goal: string;
  phase: string;
  anchorContent: string;
  planContent: string;
  decisionsContent: string;
  filesPresent: {
    anchor: boolean;
    plan: boolean;
    decisions: boolean;
  };
}

type EditableFileKind = "plan" | "decisions";

export function BentoProjectAnchorWidget({
  projectId,
}: {
  projectId: string;
}) {
  const [data, setData] = useState<ProjectMemoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingAnchor, setEditingAnchor] = useState(false);
  const [goalDraft, setGoalDraft] = useState("");
  const [phaseDraft, setPhaseDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const [openFile, setOpenFile] = useState<EditableFileKind | null>(null);
  const [fileDraft, setFileDraft] = useState("");
  const [savingFile, setSavingFile] = useState(false);

  useEffect(() => {
    let active = true;
    void callPluginRpc(fetch, "custom-instructions", "getProjectMemory", {
      projectId,
    })
      .then((res) => {
        if (!active) return;
        const memory = res as ProjectMemoryData;
        setData(memory);
        setGoalDraft(memory.goal);
        setPhaseDraft(memory.phase);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const handleInitTemplates = async () => {
    setSaving(true);
    try {
      const res = (await callPluginRpc(
        fetch,
        "custom-instructions",
        "initProjectMemoryTemplates",
        { projectId },
      )) as ProjectMemoryData;
      setData(res);
      setGoalDraft(res.goal);
      setPhaseDraft(res.phase);
      setSaving(false);
    } catch {
      setSaving(false);
    }
  };

  const handleSaveAnchor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = (await callPluginRpc(
        fetch,
        "custom-instructions",
        "saveProjectAnchorFields",
        {
          projectId,
          goal: goalDraft,
          phase: phaseDraft,
        },
      )) as ProjectMemoryData;
      setData(res);
      setGoalDraft(res.goal);
      setPhaseDraft(res.phase);
      setEditingAnchor(false);
      setSaving(false);
    } catch {
      setSaving(false);
    }
  };

  const handleClearMemory = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = (await callPluginRpc(
        fetch,
        "custom-instructions",
        "clearProjectMemory",
        { projectId },
      )) as ProjectMemoryData;
      setData(res);
      setGoalDraft(res.goal);
      setPhaseDraft(res.phase);
      setEditingAnchor(false);
      setOpenFile(null);
      setSaving(false);
    } catch {
      setSaving(false);
    }
  };

  const openMemoryFile = (kind: EditableFileKind) => {
    if (!data) return;
    setOpenFile(kind);
    setFileDraft(kind === "plan" ? data.planContent : data.decisionsContent);
  };

  const handleSaveFile = async () => {
    if (!openFile || savingFile) return;
    setSavingFile(true);
    try {
      const res = (await callPluginRpc(
        fetch,
        "custom-instructions",
        "saveProjectMemoryFile",
        {
          projectId,
          file: openFile,
          content: fileDraft,
        },
      )) as ProjectMemoryData;
      setData(res);
      setOpenFile(null);
      setSavingFile(false);
    } catch {
      setSavingFile(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
        Загрузка памяти проекта…
      </div>
    );
  }

  const hasAnyMemory =
    data &&
    (data.filesPresent.anchor ||
      data.filesPresent.plan ||
      data.filesPresent.decisions ||
      data.goal.length > 0 ||
      data.phase.length > 0);

  if (!hasAnyMemory) {
    return (
      <div className="flex flex-1 flex-col items-start justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Создайте 2-уровневую память проекта (<code>.bb/anchor.md</code>,{" "}
          <code>plan.md</code>, <code>decisions.md</code>), чтобы все сессии
          понимали цель и фазу без лишних токенов.
        </p>
        <button
          type="button"
          data-testid="bento-anchor-init"
          disabled={saving}
          onClick={handleInitTemplates}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          <Icon name="Sparkles" className="size-3.5" aria-hidden="true" />
          <span>{saving ? "Создание…" : "Создать память проекта"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2">
      {editingAnchor ? (
        <form onSubmit={handleSaveAnchor} className="flex flex-col gap-1.5">
          <input
            type="text"
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
            placeholder="Цель проекта (1–2 строки)…"
            className="h-7 rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary"
          />
          <input
            type="text"
            value={phaseDraft}
            onChange={(e) => setPhaseDraft(e.target.value)}
            placeholder="Текущая фаза…"
            className="h-7 rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary"
          />
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              data-testid="bento-anchor-delete"
              disabled={saving}
              onClick={handleClearMemory}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-[11px] text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              <Icon name="Trash2" className="size-3" aria-hidden="true" />
              <span>Удалить</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingAnchor(false)}
                className="h-6 cursor-pointer rounded px-2 text-[11px] text-muted-foreground hover:text-foreground"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-6 cursor-pointer rounded bg-primary px-2.5 text-[11px] font-medium text-primary-foreground"
              >
                {saving ? "…" : "Сохранить"}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex min-h-0 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                Цель
              </div>
              <div className="line-clamp-2 text-xs leading-snug text-foreground">
                {data?.goal || "Цель не задана"}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setEditingAnchor(true)}
                title="Редактировать якорь"
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-state-hover hover:text-foreground"
              >
                <Icon name="EditFile" className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="bento-anchor-delete"
                disabled={saving}
                onClick={handleClearMemory}
                title="Удалить якорь проекта"
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
              >
                <Icon name="Trash2" className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
              Фаза
            </span>
            <span className="truncate text-xs text-foreground">
              {data?.phase || "Не указана"}
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 pt-1">
        <button
          type="button"
          data-testid="bento-anchor-open-plan"
          onClick={() => openMemoryFile("plan")}
          className="bb-bento-pressable inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-background/60 px-2 text-[11px] font-medium text-foreground hover:bg-state-hover"
        >
          <Icon name="FileText" className="size-3" aria-hidden="true" />
          <span className="truncate">План (.bb/plan.md)</span>
        </button>
        <button
          type="button"
          data-testid="bento-anchor-open-decisions"
          onClick={() => openMemoryFile("decisions")}
          className="bb-bento-pressable inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-background/60 px-2 text-[11px] font-medium text-foreground hover:bg-state-hover"
        >
          <Icon name="Layers" className="size-3" aria-hidden="true" />
          <span className="truncate">Решения (.bb/decisions.md)</span>
        </button>
      </div>

      <Dialog
        open={openFile !== null}
        onOpenChange={(next) => {
          if (!next) setOpenFile(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {openFile === "plan"
                ? "План проекта (.bb/plan.md)"
                : "Журнал решений (.bb/decisions.md)"}
            </DialogTitle>
          </DialogHeader>
          <textarea
            value={fileDraft}
            onChange={(e) => setFileDraft(e.target.value)}
            rows={14}
            className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpenFile(null)}
              className="h-8 cursor-pointer rounded-md border border-border px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Закрыть
            </button>
            <button
              type="button"
              disabled={savingFile}
              onClick={handleSaveFile}
              className="h-8 cursor-pointer rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              {savingFile ? "Сохранение…" : "Сохранить файл"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
