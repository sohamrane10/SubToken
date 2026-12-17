"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const EDGE_ZONE_PX = 28;
const TRIGGER_DISTANCE_PX = 68;
const HOLD_MIN_MS = 110;
const SECOND_STEP_FLAG = "subtoken:back-step-triggered";

export type BackTargetAction = "results-to-form" | "landing" | "route-back";

export function performContextualBack(
  pathname: string,
  router: ReturnType<typeof useRouter>
): BackTargetAction {
  if (pathname !== "/") {
    const alreadyBackedOnce =
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(SECOND_STEP_FLAG) === pathname;

    if (
      !alreadyBackedOnce &&
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer.startsWith(window.location.origin)
    ) {
      window.sessionStorage.setItem(SECOND_STEP_FLAG, pathname);
      router.back();
      return "route-back";
    }

    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(SECOND_STEP_FLAG);
    }
    router.push("/");
    return "landing";
  }

  // On the landing + optimizer single-page flow:
  // Step 1 back: if viewing results below the form, step back up to the form.
  // Step 2 back (done again, or already at form/FAQ): return to Landing Hero top.
  const resultsEl = document.getElementById("results-heading");
  const optimizerEl = document.getElementById("optimizer");
  const y = window.scrollY;

  if (resultsEl) {
    const resultsTop =
      resultsEl.getBoundingClientRect().top + window.scrollY - 96;
    if (y >= resultsTop - 40 && optimizerEl) {
      optimizerEl.scrollIntoView({ behavior: "smooth", block: "start" });
      return "results-to-form";
    }
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
  return "landing";
}

export function EdgeNavigationGesture() {
  const pathname = usePathname();
  const router = useRouter();
  const [dragVisual, setDragVisual] = useState<{
    edge: "left" | "right";
    progress: number;
    label: string;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    edge: "left" | "right";
    startX: number;
    startY: number;
    startedAt: number;
  } | null>(null);

  useEffect(() => {
    if (pathname === "/" && typeof window !== "undefined") {
      window.sessionStorage.removeItem(SECOND_STEP_FLAG);
    }
  }, [pathname]);

  useEffect(() => {
    function getNextLabel(): string {
      if (pathname !== "/") return "Back / Home";
      const resultsEl = document.getElementById("results-heading");
      if (resultsEl) {
        const resultsTop =
          resultsEl.getBoundingClientRect().top + window.scrollY - 96;
        if (window.scrollY >= resultsTop - 40) {
          return "Back to Form";
        }
      }
      return "Back to Landing";
    }

    function onPointerDown(e: PointerEvent) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (document.querySelector('[role="dialog"]')) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest("input, textarea, select, [data-no-edge-swipe='true']")
      ) {
        return;
      }

      const vw = window.innerWidth;
      let edge: "left" | "right" | null = null;
      if (e.clientX <= EDGE_ZONE_PX) {
        edge = "left";
      } else if (e.clientX >= vw - EDGE_ZONE_PX) {
        edge = "right";
      }
      if (!edge) return;

      // Only activate on landing page if scrolled below the top hero, or on subpages
      if (pathname === "/" && window.scrollY < 100) return;

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        edge,
        startX: e.clientX,
        startY: e.clientY,
        startedAt: performance.now(),
      };
    }

    function onPointerMove(e: PointerEvent) {
      const state = dragRef.current;
      if (!state || !state.active || state.pointerId !== e.pointerId) return;

      const dx =
        state.edge === "left"
          ? e.clientX - state.startX
          : state.startX - e.clientX;
      const dy = Math.abs(e.clientY - state.startY);

      if (dy > 48 && Math.abs(dx) < dy) {
        dragRef.current = null;
        setDragVisual(null);
        return;
      }

      if (dx >= 18 && dx > dy * 1.2) {
        const progress = Math.min(1, dx / TRIGGER_DISTANCE_PX);
        setDragVisual({
          edge: state.edge,
          progress,
          label: getNextLabel(),
        });
      } else {
        setDragVisual(null);
      }
    }

    function finishDrag(e: PointerEvent) {
      const state = dragRef.current;
      if (!state || state.pointerId !== e.pointerId) return;

      const elapsed = performance.now() - state.startedAt;
      const dx =
        state.edge === "left"
          ? e.clientX - state.startX
          : state.startX - e.clientX;
      const dy = Math.abs(e.clientY - state.startY);

      dragRef.current = null;
      setDragVisual(null);

      if (
        elapsed >= HOLD_MIN_MS &&
        dx >= TRIGGER_DISTANCE_PX &&
        dx > dy * 1.4
      ) {
        performContextualBack(pathname, router);
      }
    }

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag, { passive: true });
    window.addEventListener("pointercancel", finishDrag, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [pathname, router]);

  if (!dragVisual) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed top-1/2 z-50 -translate-y-1/2 transition-opacity ${
        dragVisual.edge === "left" ? "left-3" : "right-3"
      }`}
      style={{ opacity: 0.45 + dragVisual.progress * 0.55 }}
    >
      <div className="flex items-center gap-1.5 rounded-full border border-blue-500/70 bg-zinc-950/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur">
        <ArrowLeft
          className={`h-3.5 w-3.5 text-blue-400 ${
            dragVisual.edge === "right" ? "rotate-180" : ""
          }`}
        />
        <span>{dragVisual.label}</span>
      </div>
    </div>
  );
}

export function HeaderBackButton({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [visible, setVisible] = useState(alwaysVisible || pathname !== "/");
  const [label, setLabel] = useState("Back");

  useEffect(() => {
    if (alwaysVisible || pathname !== "/") {
      setVisible(true);
      setLabel("Back");
      return;
    }

    function updateVisibility() {
      const y = window.scrollY;
      setVisible(y > 160);
      const resultsEl = document.getElementById("results-heading");
      if (resultsEl) {
        const resultsTop =
          resultsEl.getBoundingClientRect().top + window.scrollY - 96;
        setLabel(y >= resultsTop - 40 ? "Back" : "Top");
      } else {
        setLabel("Top");
      }
    }

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, [alwaysVisible, pathname]);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => performContextualBack(pathname, router)}
      aria-label="Go back or return to landing page"
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:border-blue-500/50 hover:text-blue-500 whitespace-nowrap"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  );
}
