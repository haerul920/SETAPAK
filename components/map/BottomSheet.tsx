"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ANIM_MS = 220;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Elemen yang bisa digulir terdekat di dalam lembar, dari titik sentuh ke atas. */
function scrollerFrom(target: EventTarget | null, root: HTMLElement): HTMLElement | null {
  let n = target instanceof HTMLElement ? target : null;
  while (n && n !== root) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) return n;
    n = n.parentElement;
  }
  return null;
}

/**
 * Lembar bawah (drawer) untuk layar kecil. Ditutup dengan menggeser ke bawah, dari pegangan
 * di atas atau dari isi yang sudah tergulir ke paling atas. Tombol Escape juga menutup.
 * `fill` memberi tinggi tetap supaya daftar di dalamnya bisa menggulir sendiri.
 * `peek` (pecahan tinggi layar) membuat dua posisi: mula-mula setinggi `peek`, ditarik ke atas
 * menjadi setinggi `maxHeight`. Isi hanya bisa digulir di posisi penuh.
 * `overlayHandle` menaruh pegangan di atas isi (untuk foto yang mengisi sampai tepi atas).
 */
export function BottomSheet({
  label,
  fill = false,
  maxHeight = "72dvh",
  peek,
  overlayHandle = false,
  onClose,
  children,
}: {
  label: string;
  fill?: boolean;
  /** Tinggi maksimum lembar; dipakai juga sebagai tinggi tetap bila `fill` atau `peek`. */
  maxHeight?: string;
  peek?: number;
  overlayHandle?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const snaps = peek !== undefined;
  const [expanded, setExpanded] = useState(!snaps);
  const toggleRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const content = el.querySelector<HTMLElement>("[data-sheet-content]");

    let isExpanded = !snaps;
    /** Jarak geser ke bawah untuk posisi setengah. */
    const collapsedOffset = () => (snaps ? Math.max(0, el.offsetHeight - window.innerHeight * (peek as number)) : 0);
    const base = () => (isExpanded ? 0 : collapsedOffset());

    const setY = (y: number, animate: boolean) => {
      el.style.transition = animate && !reducedMotion() ? `transform ${ANIM_MS}ms cubic-bezier(.2,.8,.2,1)` : "none";
      el.style.transform = y === 0 ? "" : `translateY(${y}px)`;
    };
    const snapTo = (exp: boolean) => {
      isExpanded = exp;
      setExpanded(exp);
      if (!exp && content) content.scrollTop = 0;
      setY(base(), true);
    };
    let justDragged = false;
    toggleRef.current = () => {
      if (snaps && !justDragged) snapTo(!isExpanded);
    };

    let closing = false;
    const close = () => {
      if (closing) return;
      closing = true;
      if (reducedMotion()) return closeRef.current();
      el.style.transition = `transform ${ANIM_MS}ms ease-in`;
      el.style.transform = "translateY(100%)";
      window.setTimeout(() => closeRef.current(), ANIM_MS);
    };

    // animasi masuk
    if (reducedMotion()) setY(base(), false);
    else {
      el.style.transition = "none";
      el.style.transform = "translateY(100%)";
      requestAnimationFrame(() => requestAnimationFrame(() => setY(base(), true)));
    }

    let tracking = false;
    let dragging = false;
    let startY = 0;
    let startT = 0;
    let dy = 0;
    let scroller: HTMLElement | null = null;

    const begin = (y: number, target: EventTarget | null) => {
      tracking = true;
      dragging = false;
      dy = 0;
      startY = y;
      startT = performance.now();
      const fromHandle = target instanceof Element && target.closest("[data-sheet-handle]");
      scroller = fromHandle ? null : scrollerFrom(target, el);
    };
    /** true bila gerakan ini milik lembar (bukan gulir isi). */
    const move = (y: number) => {
      if (!tracking) return false;
      const d = y - startY;
      if (!dragging) {
        if (d === 0) return false;
        // di posisi setengah, seluruh lembar ikut jari ke dua arah
        const free = snaps && !isExpanded;
        if (!free && (d < 0 || (scroller && scroller.scrollTop > 0))) {
          tracking = false;
          return false;
        }
        dragging = true;
        startY = y;
        startT = performance.now();
      }
      dy = y - startY;
      setY(Math.max(0, base() + dy), false);
      return true;
    };
    const end = () => {
      if (!tracking) return;
      tracking = false;
      if (!dragging) return;
      dragging = false;
      justDragged = true;
      window.setTimeout(() => (justDragged = false), 0);
      const v = dy / Math.max(1, performance.now() - startT);
      const pos = Math.max(0, base() + dy);
      if (!snaps) {
        if (dy > Math.min(140, el.offsetHeight * 0.25) || (v > 0.6 && dy > 24)) close();
        else setY(0, true);
        return;
      }
      const half = collapsedOffset();
      const closeAt = half + Math.min(140, (el.offsetHeight - half) * 0.3);
      if (v < -0.5 && dy < -16) snapTo(true);
      else if (v > 0.6 && dy > 24) {
        if (isExpanded) snapTo(false);
        else close();
      } else if (pos > closeAt) close();
      else snapTo(pos < half / 2);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        tracking = false;
        return;
      }
      begin(e.touches[0].clientY, e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault();
    };

    // seret dengan tetikus hanya dari pegangan (berguna di emulator/desktop)
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !(e.target instanceof Element) || !e.target.closest("[data-sheet-handle]")) return;
      begin(e.clientY, e.target);
      const onMove = (ev: PointerEvent) => move(ev.clientY);
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        end();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onResize = () => {
      if (!tracking) setY(base(), false);
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [snaps, peek]);

  return (
    <div
      ref={ref}
      className="peta-noprint fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-3xl border-t border-current/15 bg-[#181410] shadow-2xl will-change-transform"
      style={fill || snaps ? { height: maxHeight } : { maxHeight }}
      role="dialog"
      aria-label={label}
      data-lenis-prevent
      data-expanded={expanded || undefined}
    >
      <div
        data-sheet-handle
        onClick={() => toggleRef.current()}
        className={cn(
          "flex shrink-0 cursor-grab touch-none justify-center py-3 active:cursor-grabbing",
          overlayHandle && "absolute inset-x-0 top-0 z-10 pb-6 bg-gradient-to-b from-black/45 to-transparent"
        )}
        aria-hidden
      >
        <span className={cn("h-1.5 w-12 rounded-full", overlayHandle ? "bg-white/85 shadow" : "bg-current/30")} />
      </div>
      <div
        data-sheet-content
        className={cn("min-h-0 flex-1", fill ? "flex flex-col" : expanded ? "overflow-y-auto overscroll-contain" : "overflow-hidden")}
      >
        {children}
      </div>
    </div>
  );
}
