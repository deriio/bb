# BB v2 — Bento Workspace Design System (`DESIGN.md`)

## 1. Product Model: 3-Level Fractal Bento
BB v2 is a self-extending, plugin-first agentic workspace (not a code-only IDE). All 3 levels use composable layouts driven by plugins and existing BB business logic/hotkeys/themes.

- **Level 1 — Office (Global Bento):** Cross-project orientation canvas (projects, global pulse, Chief-of-Staff / Hermes plugin, memory, workflows, automations — user-composed).
- **Level 2 — Project (Project Bento):** Each project owns its own Bento layout tailored to its domain (Code, Legal/Docs, Creative/Agency, Hybrid) with zero forced dev noise.
- **Level 3 — Session (Coupled Stage):** Focused 2–3 slot stage: primary Agent Chat + attached contextual plugin slots (Artifact/Doc, Preview/Browser, MCP, Diff/Terminal). Modes: `Chat` | `Split` | `Artifact Focus` (chat collapses to compact prompt bar).

## 2. Navigation & Global Chrome
- **Top Compass Bar (`40px` height):** Replaces permanent heavy sidebar.
  - Left: Clickable breadcrumb trail (`Офис › Проект › Сессия`).
  - Right: **Live Pulse** button (cross-project waiting/completed agents popover, accessible from any level), **Edit Grid** toggle (Levels 1–2), and existing theme/settings controls.
- **iOS Widget → Full Plugin Tab:** Every Bento tile shows glanceable live state. Clicking the top-right `↗` affordance opens the full existing BB plugin tab; `Esc` or `←` returns to the Bento grid without losing state.

## 3. Adaptive Bento Grid Math
- **Base Cell Unit (`1×1`):** `colW` min `140px`, ideal `~175px`, max `210px`; `gap`: `12px` (`10px` below `900px`).
- **Container-Driven Discrete Tiers:**
  - `< 900px` → `4` cols (`xs4`)
  - `900–1279px` → `6` cols (`sm6`)
  - `1280–1679px` → `8` cols (`md8`)
  - `1680–2199px` → `10` cols (`lg10`)
  - `≥ 2200px` → `12` cols (`xl12`, centered `max-width: 2400px`)
- **Row Height:** `clamp(124px, 14vh, 160px)` (never `100vh / N`; grid scrolls vertically when needed).
- **Layout Persistence:** Per-tier JSON layout cache (`layouts: { xs4, sm6, md8, lg10, xl12 }`) per scope (`office`, `project:<id>`, `session:<id>`) with automatic reflow fallback and project-level default inheritance for new sessions.
- **Responsive Widget Internals:** Every tile sets `container-type: inline-size`; widgets adapt density via CSS `@container` queries rather than viewport media queries.

## 4. Visual Language — A1 Precision Graphite
All surfaces map onto BB v1 CSS variables (`--canvas`, `--sidebar`, `--surface-*`, `--primary`, `--radius`) so existing v1 themes and backgrounds carry over automatically.

- **Default Surface Palette (Precision Graphite):**
  - Canvas: `#0C0C0D` (`--canvas`)
  - Tile Surface: `#141416` (`--surface-raised`)
  - Border: `1px solid rgba(255,255,255,0.075)` + top specular hairline `inset 0 1px 0 rgba(255,255,255,0.04)`
  - Inner Dividers: `1px solid rgba(255,255,255,0.06)` (clean tabular row separation)
  - Signal Accent: single disciplined accent (`--primary`, default terracotta `#F97316`) + semantic status dots only.
- **Concentric Geometry:** Outer shell `18px` → Tile `12px` (`var(--radius)`) → Inner controls/rows `6–8px`. Padding `14–16px` inside tiles.
- **Typography (Anti-Slop Rule):**
  - Primary UI & Numbers: `Onest` (fallback `-apple-system, BlinkMacSystemFont, sans-serif`) with `font-variant-numeric: tabular-nums`.
  - **Minimal Monospace:** Reserve `JetBrains Mono` strictly for real code, git refs, and file paths — never for general UI labels, kickers, or badges.
  - Scale: Hero KPI `30–34px / 600 / -0.04em`, Tile Headline `16–17px / 600 / -0.025em`, Row `12.5–13px / 500`, Kicker `11px / 500 / +0.04em uppercase` in muted ink.
- **Iconography:** Monochrome `1.5px` stroke vector icons via BB's native `<Icon />` (`@hugeicons/react`) only. Zero emoji in UI chrome.

## 5. Plugin Widget Contract & Resilience
- **Declarative Widget Manifest:**
  - `id`, `pluginId`, `title`, `icon`, `scopes: ('office' | 'project' | 'session')[]`, `sizes: Array<[w, h]>`, `minCols`, `openTarget` (plugin tab route/id).
- **Unified `BentoTileShell`:** Renders header, `↗` expand trigger, edit-mode controls (resize/remove/drag), and wraps body in a per-tile **`ErrorBoundary`** (broken widget isolates failure inside the tile with a **"Fix with agent"** action).
- **Auto-Adapter:** Existing BB plugins without a custom widget automatically receive a clean fallback tile (icon, status summary, `↗` open full tab).

## 6. Interaction Craft (`emil-design-eng`)
- **Curves & Timing:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; UI transitions strictly `< 250ms` (`140–180ms` default). Never use `transition: all` or `ease-in`.
- **GPU-Only Motion:** Animate only `transform` and `opacity`.
- **Press Feedback:** Pressable buttons/rows use `:active { transform: scale(0.97); }` (`140ms var(--ease-out)`).
- **Origin-Aware Overlays:** Popovers (Pulse, Catalog) scale from trigger origin (`scale(0.96) → 1`, never `scale(0)`). Modals stay centered.
- **Keyboard Speed:** Zero animation on keyboard-initiated actions (`Cmd+K`, level hotkeys).
- **Touch Safety:** Gate hover lifts behind `@media (hover: hover) and (pointer: fine)` and respect `prefers-reduced-motion`.
