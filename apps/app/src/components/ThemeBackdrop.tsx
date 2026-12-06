import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  getCurrentAppThemeCss,
  subscribeAppThemeChange,
} from "@/lib/themes";
import {
  buildMeshGradientBackground,
  parseThemeBuilderConfig,
  type AnimatedWallpaperKind,
  type ThemeBuilderConfig,
} from "@/lib/themes/theme-builder";

const FILM_GRAIN_SVG_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

function useActiveThemeBuilderConfig(): ThemeBuilderConfig | null {
  const css = useSyncExternalStore(
    subscribeAppThemeChange,
    getCurrentAppThemeCss,
    () => "",
  );
  return parseThemeBuilderConfig(css);
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isAnimatedWallpaperKind(kind: string): kind is AnimatedWallpaperKind {
  return (
    kind === "aurora" ||
    kind === "particles" ||
    kind === "matrix" ||
    kind === "waves" ||
    kind === "starfield" ||
    kind === "grid"
  );
}

function AnimatedWallpaperCanvas({
  kind,
  primaryColor,
  foreground,
  opacity,
  density,
  size,
  speed,
}: {
  kind: AnimatedWallpaperKind;
  primaryColor: string;
  foreground: string;
  opacity: number;
  density: number;
  size: number;
  speed: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = prefersReducedMotion() || speed === 0;
    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particleCount = Math.max(12, Math.round(density * 1.1));
    const particles = Array.from({ length: particleCount }, (_, index) => ({
      x: ((index * 97 + 13) % 1000) / 1000,
      y: ((index * 53 + 173) % 1000) / 1000,
      vx: (((index % 7) - 3) * 0.00014 || 0.00009) * speed,
      vy: ((((index * 3) % 7) - 3) * 0.00014 || -0.00008) * speed,
      radius: (1 + (index % 3) * 0.65) * size,
      depth: 0.35 + ((index * 37) % 100) / 100,
    }));

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const drawFrame = (timeMs: number) => {
      const t = timeMs * 0.001 * speed;
      ctx.clearRect(0, 0, width, height);

      if (kind === "aurora") {
        const scale = 0.75 + size * 0.2;
        const blobs = [
          {
            cx: width * (0.25 + 0.14 * Math.sin(t * 0.23)),
            cy: height * (0.3 + 0.12 * Math.cos(t * 0.19)),
            r: Math.max(width, height) * 0.42 * scale,
            color: primaryColor,
            alpha: 0.28,
          },
          {
            cx: width * (0.75 + 0.12 * Math.cos(t * 0.17)),
            cy: height * (0.65 + 0.14 * Math.sin(t * 0.21)),
            r: Math.max(width, height) * 0.38 * scale,
            color: primaryColor,
            alpha: 0.18,
          },
          {
            cx: width * (0.5 + 0.15 * Math.sin(t * 0.13 + 1.4)),
            cy: height * (0.22 + 0.1 * Math.cos(t * 0.15)),
            r: Math.max(width, height) * 0.32 * scale,
            color: foreground,
            alpha: 0.08,
          },
        ];

        for (const blob of blobs) {
          const gradient = ctx.createRadialGradient(
            blob.cx,
            blob.cy,
            0,
            blob.cx,
            blob.cy,
            blob.r,
          );
          gradient.addColorStop(0, blob.color);
          gradient.addColorStop(1, "transparent");
          ctx.globalAlpha = blob.alpha;
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.globalAlpha = 1;
      } else if (kind === "particles") {
        const maxDist = 110 + (100 - density) * 0.6;
        for (const p of particles) {
          if (!reduced) {
            p.x = (p.x + p.vx + 1) % 1;
            p.y = (p.y + p.vy + 1) % 1;
          }
        }
        for (let i = 0; i < particles.length; i += 1) {
          const a = particles[i];
          const ax = a.x * width;
          const ay = a.y * height;

          ctx.globalAlpha = 0.55;
          ctx.fillStyle = i % 3 === 0 ? primaryColor : foreground;
          ctx.beginPath();
          ctx.arc(ax, ay, a.radius, 0, Math.PI * 2);
          ctx.fill();

          for (let j = i + 1; j < particles.length; j += 1) {
            const b = particles[j];
            const bx = b.x * width;
            const by = b.y * height;
            const dist = Math.hypot(ax - bx, ay - by);
            if (dist < maxDist) {
              ctx.globalAlpha = (1 - dist / maxDist) * 0.2;
              ctx.strokeStyle = primaryColor;
              ctx.lineWidth = Math.max(0.6, size * 0.65);
              ctx.beginPath();
              ctx.moveTo(ax, ay);
              ctx.lineTo(bx, by);
              ctx.stroke();
            }
          }
        }
        ctx.globalAlpha = 1;
      } else if (kind === "matrix") {
        const spacing = Math.max(16, Math.round(52 - density * 0.34));
        const cols = Math.ceil(width / spacing);
        const rows = Math.ceil(height / spacing);
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const x = c * spacing + spacing * 0.5;
            const y = r * spacing + spacing * 0.5;
            const wave = reduced
              ? 0.45
              : 0.5 + 0.5 * Math.sin(c * 0.35 + r * 0.25 - t * 1.4);
            ctx.globalAlpha = 0.1 + wave * 0.34;
            ctx.fillStyle = wave > 0.68 ? primaryColor : foreground;
            ctx.beginPath();
            ctx.arc(x, y, (0.8 + wave * 0.9) * size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      } else if (kind === "waves") {
        const lines = Math.max(4, Math.round(density * 0.18));
        ctx.lineWidth = Math.max(0.8, size * 0.85);
        for (let l = 0; l < lines; l += 1) {
          const ratio = l / Math.max(1, lines - 1);
          const baseY = height * (0.15 + ratio * 0.72);
          ctx.beginPath();
          for (let x = 0; x <= width; x += 24) {
            const nx = x / Math.max(1, width);
            const y =
              baseY +
              Math.sin(nx * 5.2 + t * 0.9 + l * 0.65) * (24 + size * 10) +
              Math.cos(nx * 2.4 - t * 0.55 + l * 0.4) * 16;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = l % 2 === 0 ? primaryColor : foreground;
          ctx.globalAlpha = l % 2 === 0 ? 0.28 : 0.11;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (kind === "starfield") {
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          if (!reduced) {
            p.y = (p.y - 0.00022 * p.depth * speed + 1) % 1;
          }
          const twinkle = reduced
            ? 0.65
            : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.2 + p.depth) + i));
          ctx.globalAlpha = twinkle * 0.75;
          ctx.fillStyle = i % 5 === 0 ? primaryColor : foreground;
          ctx.beginPath();
          ctx.arc(
            p.x * width,
            p.y * height,
            (0.6 + p.depth * 1.1) * size,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (kind === "grid") {
        const spacing = Math.max(26, Math.round(78 - density * 0.48));
        ctx.strokeStyle = foreground;
        ctx.lineWidth = Math.max(0.5, size * 0.45);
        ctx.globalAlpha = 0.07;
        for (let x = 0; x <= width; x += spacing) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = 0; y <= height; y += spacing) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        // Softly pulsing intersection nodes
        const cols = Math.ceil(width / spacing);
        const rows = Math.ceil(height / spacing);
        for (let r = 0; r <= rows; r += 1) {
          for (let c = 0; c <= cols; c += 1) {
            const pulse = reduced
              ? 0.5
              : 0.5 + 0.5 * Math.sin(c * 0.5 - r * 0.4 + t * 1.1);
            if (pulse < 0.72) continue;
            ctx.globalAlpha = (pulse - 0.72) * 1.8;
            ctx.fillStyle = primaryColor;
            ctx.beginPath();
            ctx.arc(c * spacing, r * spacing, 1.3 * size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      if (!reduced) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
      }
    };

    animationFrameId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [kind, primaryColor, foreground, density, size, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full"
      style={{ opacity: opacity / 100 }}
    />
  );
}

export function ThemeBackdrop() {
  const config = useActiveThemeBuilderConfig();
  if (!config || config.wallpaperKind === "none") return null;

  const {
    mode,
    background,
    sidebar,
    surface,
    surfaceOpacity,
    backdropBlur,
    wallpaperKind,
    wallpaperUrl,
    wallpaperOpacity,
    accent,
    foreground,
    meshColors,
    meshSeed,
    meshGrain,
    animDensity,
    animSize,
    animSpeed,
    animColor,
  } = config;

  const scrimAlpha = Math.max(0, Math.round(surfaceOpacity * 0.45));

  if (
    (wallpaperKind === "image" || wallpaperKind === "video") &&
    !wallpaperUrl
  ) {
    return null;
  }

  const content = (
    <>
      <style>{`
        :root, .light, .dark {
          --accent: color-mix(in oklab, ${accent} 14%, ${surface});
          --sidebar-accent: color-mix(in oklab, ${accent} 14%, ${sidebar});
        }
        body.bb-app-shell .group\\/sidebar-wrapper,
        body.bb-app-shell [data-sidebar="inset"],
        body.bb-app-shell [data-sidebar="inset"]::before,
        body.bb-app-shell [data-sidebar="content"] {
          background-color: transparent !important;
          background-image: none !important;
        }
        body.bb-app-shell [data-secondary-panel-island] > div,
        body.bb-app-shell [data-secondary-panel-island] [data-sidebar-split-container],
        body.bb-app-shell [data-secondary-panel-island] section {
          background-color: transparent !important;
        }
        body.bb-app-shell [data-thread-chat-island] {
          margin: 0;
          height: 100% !important;
          border: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          background: linear-gradient(
            90deg,
            transparent 0%,
            color-mix(in srgb, ${background} 74%, transparent) 16%,
            color-mix(in srgb, ${background} 90%, transparent) 30%,
            color-mix(in srgb, ${background} 90%, transparent) 70%,
            color-mix(in srgb, ${background} 74%, transparent) 84%,
            transparent 100%
          ) !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        body.bb-app-shell [data-thread-chat-island] [data-user-message-bubble] {
          background-color: color-mix(in oklab, var(--ink) ${mode === "dark" ? 5.5 : 4.5}%, transparent) !important;
          border-color: transparent !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        body.bb-app-shell [data-thread-composer-footer] {
          background: linear-gradient(
            to bottom,
            color-mix(in srgb, ${background} 92%, transparent) 0%,
            ${background} 10px,
            ${background} 100%
          ) !important;
        }
      `}</style>
      <div
        data-theme-backdrop
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {wallpaperKind === "mesh" && (
          <>
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: meshColors[0],
                backgroundImage: buildMeshGradientBackground(
                  meshColors,
                  meshSeed,
                ),
                filter: "blur(56px) saturate(1.25)",
                transform: "scale(1.22)",
                opacity: wallpaperOpacity / 100,
              }}
            />
            {meshGrain > 0 && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: FILM_GRAIN_SVG_DATA_URI,
                  backgroundRepeat: "repeat",
                  backgroundSize: "160px 160px",
                  mixBlendMode: "soft-light",
                  opacity: Math.min(0.65, (meshGrain / 100) * 0.75),
                }}
              />
            )}
          </>
        )}
        {wallpaperKind === "image" && wallpaperUrl && (
          <img
            src={wallpaperUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{ opacity: wallpaperOpacity / 100 }}
          />
        )}
        {wallpaperKind === "video" && wallpaperUrl && (
          <video
            src={wallpaperUrl}
            autoPlay
            loop
            muted
            playsInline
            className="h-full w-full object-cover"
            style={{ opacity: wallpaperOpacity / 100 }}
          />
        )}
        {isAnimatedWallpaperKind(wallpaperKind) && (
          <AnimatedWallpaperCanvas
            kind={wallpaperKind}
            primaryColor={animColor ?? accent}
            foreground={foreground}
            opacity={wallpaperOpacity}
            density={animDensity}
            size={animSize}
            speed={animSpeed}
          />
        )}
        {scrimAlpha > 0 && (
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: background,
              opacity: scrimAlpha / 100,
            }}
          />
        )}
      </div>
    </>
  );

  if (typeof document === "undefined") return null;
  return createPortal(content, document.body);
}
