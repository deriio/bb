---
name: bb-bento-widgets
description: "Author BB plugins and native Bento workspace widgets using PluginAppSlots.bentoWidget, BentoTileShell, container queries, BB CSS tokens, and emil-design-eng interaction craft."
---

# Authoring BB Bento Widgets

BB v2 uses a 3-level fractal Bento workspace:

- **Office (`"office"`):** Cross-project orientation canvas (`/`).
- **Project (`"project"`):** Project-scoped dashboard (`/projects/:projectId`).
- **Session (`"session"`):** Coupled chat + contextual plugin stage.

Plugins expose glanceable live tiles via `app.slots.bentoWidget(...)` inside `definePluginApp((app) => { ... })`. Existing plugins that register a `navPanel` without a `bentoWidget` automatically receive an A1 fallback tile with their icon and an `↗` expand link.

## 1. Slot Contract (`PluginAppSlots.bentoWidget`)

Signature in `@get-bb/plugin-sdk/app`:

```ts
app.slots.bentoWidget(registration: PluginBentoWidgetRegistration): void;
```

### `PluginBentoWidgetRegistration` fields

| Field            | Type                                                 | Required | Notes |
| ---------------- | ---------------------------------------------------- | -------- | ----- |
| `id`             | `string`                                             | Yes      | Unique within plugin (`[a-zA-Z0-9_-]`). |
| `title`          | `string`                                             | Yes      | Displayed as the tile kicker in `BentoTileShell`. |
| `description`    | `string`                                             | No       | Short widget description shown in catalog and `bb bento widgets`. |
| `icon`           | `BbIconName`                                         | No       | Hugeicons name; defaults to plugin branding / `"Plug02"`. |
| `scopes`         | `ReadonlyArray<"office" \| "project" \| "session">`  | Yes      | Non-empty array of scopes where the widget can appear. |
| `projectIds`     | `ReadonlyArray<string>`                              | No       | Optional allow-list restricting `"project"` scope tiles to specific projects. |
| `sizes`          | `ReadonlyArray<readonly [number, number]>`           | No       | Allowed `[w, h]` grid spans. Defaults to `[[2,1],[3,1],[4,1],[3,2],[4,2]]`. |
| `minCols`        | `number`                                             | No       | Minimum column span (positive integer, default `2`). |
| `minRows`        | `number`                                             | No       | Minimum row span (positive integer, default `1`). Set `2` for multi-row list/KPI widgets so the size picker never crushes them into 1 row. |
| `mobilePriority` | `1 \| 2 \| 3 \| 4 \| "hidden"`                       | No       | Mobile ordering bucket (`1` top, `4` bottom, `"hidden"` omitted on phone auto-layout; defaults to `2`). |
| `mobileSize`     | `readonly [number, number]`                          | No       | Preferred mobile span (`[1\|2, h]`). |
| `openTarget`     | `string`                                             | No       | Absolute route (`"/plugins/..."`) or relative `panelPath` for the top-right `↗` expand button. |
| `render`         | `(props: PluginBentoWidgetRenderProps) => ReactNode` | Yes      | Renders the tile body inside `BentoTileShell`. |

`PluginBentoWidgetRenderProps`:

```ts
interface PluginBentoWidgetRenderProps {
  scope: "office" | "project" | "session";
  projectId?: string;
  threadId?: string;
  width: number;  // grid column span (w)
  height: number; // grid row span (h)
}
```

## 2. Architecture: Shell, Isolation & Container Queries

Every widget renders inside:

```
BentoTileShell (header + ↗ expand + edit controls + container-type: inline-size)
  └─ BentoTileErrorBoundary (per-tile crash isolation + "Починить агентом")
       └─ PluginSlotMount (plugin runtime boundary & crash reset)
            └─ your widget render() output
```

### Layout & CSS Rules

1. **Never hardcode viewport breakpoints** (`@media (min-width: ...)` or `md:`/`lg:` Tailwind viewport prefixes) inside a widget. Each tile defines `container-type: inline-size; container-name: bento-tile;` — adapt density via CSS `@container bento-tile (...)` (or Tailwind `@container` / `props.width` & `props.height`).
2. **Use BB CSS tokens** so every v1 theme and backdrop carries over automatically:
   - Surfaces & borders: `--surface-raised`, `--border`, `--canvas`, `--state-hover`, `--bb-bento-divider`
   - Ink & accent: `--foreground`, `--muted-foreground`, `--primary`, `--primary-foreground`, `--success`, `--destructive-text`
   - Geometry: `--radius` (`12px` tile, `6–8px` inner controls, `14px` tile padding handled by shell)
3. **Icons & Typography:**
   - Use `experimental_Icon` from `@get-bb/plugin-sdk/app` (or `<Icon />` from `@bb/shared-ui/icon` in core) with monochrome `1.5px` stroke vector icons. **Zero emoji** in UI chrome.
   - Use `tabular-nums` (`font-variant-numeric: tabular-nums`) for all counts, percentages, and timestamps.
   - Reserve monospace (`font-mono`) strictly for real code, git refs, and file paths — never for general labels, kickers, or badges.
4. **Keep widget bodies bounded:** Fill available flex height (`flex min-h-0 flex-1 flex-col`) without overflowing the tile; scroll internally when showing lists. `.bb-bento-tile-body` enforces `min-height: 0; overflow-y: auto; overflow-x: hidden;` so content never clips through bottom padding or borders.
5. **Respect row height budget (`h=1` vs `h>=2`):**
   - **`h === 1` (~75px body):** Render a **single compact horizontal strip only** (icon + title/status on the left, primary action button vertically centered on the right). Never stack headers, multi-line descriptions, and bottom footers vertically inside an `h=1` tile.
   - **`h >= 2`:** Use vertical layout (KPI header + scrollable list/content + footer). If your widget requires vertical space, declare `minRows: 2` (and omit `[*, 1]` entries from `sizes`).
6. **Action button sizing (no stretched boxes):** Action buttons in grids or toolbars MUST use a fixed comfortable height (`36–40px`, e.g. `h-[38px]`) with `align-items: start; align-content: start;` on the grid container — **never** `align-items: stretch` or `flex-1` vertically, which stretches buttons into tall hollow boxes.

## 3. Interaction Craft (`DESIGN.md` / `emil-design-eng`)

- **Easing & duration:** Use `--bb-ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and keep UI transitions strictly `< 250ms` (`140–180ms` default). Never use `transition: all` or `ease-in`.
- **GPU-only motion:** Animate only `transform` and `opacity` (plus subtle `background-color` / `border-color` state shifts).
- **Press feedback:** Every interactive button or row must respond with `:active { transform: scale(0.97); }` (or reuse `.bb-bento-pressable` / `.bb-bento-row`).
- **Touch & motion safety:** Gate hover lifts behind `@media (hover: hover) and (pointer: fine)` and respect `@media (prefers-reduced-motion: reduce)`.
- **Keyboard speed:** Zero animation on keyboard-initiated navigation or command shortcuts.

## 4. Minimal Example (KPI / Chief-of-Staff Tile)

```tsx
import { defineRpcContract } from "@get-bb/plugin-sdk";
import {
  definePluginApp,
  experimental_Icon as BbIcon,
  experimental_useRpcQuery,
  useBbNavigate,
  type PluginBentoWidgetRenderProps,
} from "@get-bb/plugin-sdk/app";
import { z } from "zod";
import "./widget.css";

const chiefContract = defineRpcContract({
  "chief.summary": {
    input: z.object({
      scope: z.enum(["office", "project", "session"]),
      projectId: z.string().optional(),
    }),
    output: z.object({
      completed: z.number(),
      total: z.number(),
      activeFocus: z.string(),
      needsReview: z.number(),
    }),
  },
});

function ChiefOfStaffTile({ scope, projectId, width }: PluginBentoWidgetRenderProps) {
  const navigate = useBbNavigate();
  const { data } = experimental_useRpcQuery({
    contract: chiefContract,
    method: "chief.summary",
    input: { scope, projectId },
  });

  const completed = data?.completed ?? 0;
  const total = data?.total ?? 0;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="cos-tile flex min-h-0 flex-1 flex-col justify-between gap-2 tabular-nums">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-[30px] leading-none font-semibold tracking-[-0.04em] text-foreground">
            {pct}%
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {data?.activeFocus ?? "Нет активного фокуса"}
          </p>
        </div>

        <span className="cos-badge inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          {completed}/{total}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        <span className="cos-hide-compact truncate text-[11px] text-muted-foreground">
          {width >= 3 ? "Требуют решения" : "Ожидают"}: {data?.needsReview ?? 0}
        </span>
        <button
          type="button"
          onClick={() => navigate.toPluginPanel("briefing")}
          className="cos-action inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface-raised px-2.5 text-xs font-medium text-foreground"
        >
          <span>Сводка</span>
          <BbIcon name="ArrowUpRight" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.bentoWidget({
    id: "chief-briefing",
    title: "Фокус дня",
    icon: "Target02",
    scopes: ["office", "project"],
    sizes: [
      [3, 1],
      [4, 1],
      [4, 2],
    ],
    minCols: 2,
    openTarget: "briefing",
    render: (props) => <ChiefOfStaffTile {...props} />,
  });
});
```

Companion `widget.css` (container-driven density + `emil-design-eng` motion):

```css
.cos-action {
  transition:
    transform 140ms var(--bb-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    background-color 140ms var(--bb-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
}

.cos-action:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .cos-action:hover {
    background-color: var(--state-hover);
  }
}

@container bento-tile (max-width: 260px) {
  .cos-hide-compact,
  .cos-badge {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cos-action {
    transition-property: background-color;
    transform: none !important;
  }
}
```

## 5. Self-Extending Container & 3-Device Bento CLI

To add custom widgets without rebuilding `GG.app`, initialize the local extensions plugin and reload it live:

```sh
bb bento init-extensions --install --json
bb plugin build ~/.bb/bento-widgets
bb plugin reload user-bento-widgets
bb bento layout add --widget plugin:user-bento-widgets:my-widget --device all --json
```

See the global `bb-workspace-architect` skill for full workspace choreography across plugins, 3-device layouts, themes, roles, project memory, notes, and automations.
