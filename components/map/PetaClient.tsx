"use client";

import type { Map as MlMap } from "maplibre-gl";
import { ListOrdered, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailDrawer } from "@/components/detail/DetailDrawer";
import { TraceDrawer } from "@/components/detail/TraceDrawer";
import { categoryLabels, kingdoms, sortedEvents, siteBySlug, type Category } from "@/data";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  axisYear,
  eventMatches,
  eventsInRange,
  parseState,
  rangeAround,
  serializeState,
  visiblePins,
} from "@/lib/peta-data";
import { usePetaPrefs, usePetaStore } from "@/lib/peta-store";
import { posToYear, yearToPos } from "@/lib/peta-time";
import { END_YEAR } from "@/lib/time-scale";
import { useCopy } from "@/lib/useCopy";
import { cn } from "@/lib/utils";
import { NusantaraMap } from "./NusantaraMap";
import { RangeEventList } from "./RangeEventList";
import { SearchBox } from "./SearchBox";
import { SiteCard } from "./SiteCard";
import { TimeAxis } from "./TimeAxis";

const CATS = Object.keys(categoryLabels) as Category[];
const TEXT_PX = { sm: 14, md: 16, lg: 18 } as const;

/** Halaman Peta Waktu: peta Nusantara, sumbu waktu bergaya guliran, dan daftar peristiwa. */
export function PetaClient() {
  const { t } = useCopy();
  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const topBarRef = useRef<HTMLDivElement>(null);
  const bottomBarRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const range = usePetaStore((s) => s.range);
  const mode = usePetaStore((s) => s.mode);
  const filters = usePetaStore((s) => s.filters);
  const showAll = usePetaStore((s) => s.showAll);
  const layers = usePetaStore((s) => s.layers);
  const view = usePetaStore((s) => s.view);
  const evId = usePetaStore((s) => s.ev);
  const siteSlug = usePetaStore((s) => s.site);
  const playing = usePetaStore((s) => s.playing);
  const hoverKingdom = usePetaStore((s) => s.hoverKingdom);
  const sheet = usePetaStore((s) => s.sheet);
  const setSheet = usePetaStore((s) => s.setSheet);
  const timeAxisCollapsed = usePetaStore((s) => s.timeAxisCollapsed);
  const textSize = usePetaPrefs((s) => s.textSize);
  const [pulse, setPulse] = useState<ReadonlySet<string>>(new Set());
  const [showEventsAside, setShowEventsAside] = useState(false);

  const toggleEvents = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSheet(sheet === "list" ? "none" : "list");
    } else {
      setShowEventsAside((v) => !v);
    }
  };

  // Animasi masuk antarmuka peta menggunakan GSAP
  useGSAP(
    () => {
      if (topBarRef.current) {
        gsap.fromTo(
          topBarRef.current,
          { y: -18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, ease: "power3.out" }
        );
      }
      if (bottomBarRef.current) {
        gsap.fromTo(
          bottomBarRef.current,
          { y: 28, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, delay: 0.08, ease: "power3.out" }
        );
      }
    },
    { scope: rootRef }
  );

  // status awal dari query string, lalu opsi tersimpan
  useEffect(() => {
    void usePetaPrefs.persist.rehydrate();
    const params = new URLSearchParams(window.location.search);
    if (params.has("petadebug"))
      (window as unknown as { __peta?: typeof usePetaStore }).__peta = usePetaStore;
    const st = parseState(params, CATS);
    usePetaStore.getState().hydrate(st);
    const ev = st.ev ? sortedEvents.find((e) => e.id === st.ev) : undefined;
    if (ev) {
      const s = usePetaStore.getState();
      s.setRange(rangeAround(ev));
      s.select(ev.siteSlug, ev.id);
      const site = ev.siteSlug ? siteBySlug[ev.siteSlug] : undefined;
      if (site) s.flyTo(site.coords.lat, site.coords.lng, 8);
    }
    setReady(true);
  }, []);

  // ukuran teks: skala rem pada seluruh halaman peta, dipulihkan saat keluar
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.fontSize;
    html.style.fontSize = `${TEXT_PX[textSize]}px`;
    return () => {
      html.style.fontSize = prev;
    };
  }, [textSize]);

  // simpan status di query string (tidak saat memutar, supaya riwayat peramban tidak diganggu)
  useEffect(() => {
    if (!ready || playing) return;
    const id = window.setTimeout(() => {
      const qs = serializeState({
        range,
        mode,
        filters,
        showAll,
        layers,
        view,
        ev: evId,
        site: siteSlug,
      });
      window.history.replaceState(
        null,
        "",
        qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      );
    }, 350);
    return () => window.clearTimeout(id);
  }, [ready, playing, range, mode, filters, showAll, layers, view, evId, siteSlug]);

  // memutar waktu: melaju dengan kecepatan konstan di sepanjang sumbu (~55 detik dari awal hingga 2026)
  useEffect(() => {
    if (!playing) return;
    const PLAY_POS_PER_SEC = 0.018;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = usePetaStore.getState();
      const { from, to } = s.range;
      const pFrom = yearToPos(s.mode, from);
      const pTo = yearToPos(s.mode, to);
      const pWidth = Math.max(0.008, pTo - pFrom);
      const step = PLAY_POS_PER_SEC * dt;
      const nextPTo = Math.min(1, pTo + step);
      const nextPFrom = Math.max(0, nextPTo - pWidth);
      const newFrom = posToYear(s.mode, nextPFrom);
      const newTo = nextPTo >= 1 ? END_YEAR : posToYear(s.mode, nextPTo);
      s.setRange({ from: newFrom, to: newTo });
      const fired = sortedEvents.filter(
        (e) => e.siteSlug && axisYear(e) > to && axisYear(e) <= newTo && eventMatches(e, s.filters)
      );
      if (fired.length) {
        const slugs = new Set(fired.map((e) => e.siteSlug as string));
        setPulse(slugs);
        window.setTimeout(() => setPulse((p) => (p === slugs ? new Set() : p)), 1900);
      }
      if (nextPTo >= 1 || newTo >= END_YEAR) s.setPlaying(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // spasi memutar atau menjeda di mana pun kecuali saat mengetik
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [role='slider'], button, a, summary")) return;
      e.preventDefault();
      usePetaStore.getState().togglePlay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pins = useMemo(() => visiblePins(range, filters, showAll), [range, filters, showAll]);
  const events = useMemo(() => eventsInRange(range, filters), [range, filters]);
  const kingdom = hoverKingdom ? kingdoms.find((k) => k.id === hoverKingdom) : undefined;
  const glow = kingdom
    ? { lat: kingdom.center.lat, lng: kingdom.center.lng, name: kingdom.name }
    : null;
  const onReady = useCallback((m: MlMap) => {
    mapRef.current = m;
  }, []);

  const btn =
    "inline-flex h-9 items-center gap-1.5 rounded-full border border-current/25 bg-[var(--surface)] px-3.5 text-xs transition-colors hover:border-[var(--accent)]";

  return (
    <div
      ref={rootRef}
      className="peta-root fixed inset-0 z-0 flex overflow-hidden bg-[#14100c] text-[#f5ecdc]"
      style={{ ["--ink" as string]: "#f5ecdc", ["--surface" as string]: "rgba(22,18,14,0.97)" }}
      data-peta
    >
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1">
          {ready && (
            <NusantaraMap
              pins={pins}
              toYear={range.to}
              pulse={pulse}
              glow={glow}
              onReady={onReady}
            />
          )}
          <div
            ref={topBarRef}
            className="peta-noprint pointer-events-none absolute left-3 right-16 top-16 z-10 flex items-center gap-1.5 sm:right-auto sm:max-w-[calc(100%-6rem)] sm:gap-2"
          >
            <div className="pointer-events-auto min-w-0 flex-1 sm:w-[300px] sm:flex-none">
              <SearchBox />
            </div>
            <div className="pointer-events-auto shrink-0">
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                className={cn(
                  btn,
                  "backdrop-blur-md",
                  (showEventsAside || sheet === "list") &&
                    "border-[var(--accent)] text-[var(--accent)] font-medium"
                )}
                onClick={toggleEvents}
                aria-label={`${events.length} ${t.peta.openList}`}
                title={showEventsAside ? "Sembunyikan daftar peristiwa" : "Buka daftar peristiwa"}
              >
                <ListOrdered className="h-4 w-4 shrink-0" aria-hidden />
                <span className="tabular-nums">{events.length}</span>
                <span className="hidden md:inline">{t.peta.openList}</span>
              </motion.button>
            </div>
          </div>
          {/* Kartu situs: melayang di kiri pada layar md+, tampil sebagai lembar bawah solid pada mobile */}
          <div className="pointer-events-none hidden md:flex absolute inset-y-0 left-3 z-20 flex-col justify-end pb-3 pt-28">
            <SiteCard />
          </div>
          <p className="peta-print-note hidden">{t.peta.printNote}</p>
        </div>
        <div
          ref={bottomBarRef}
          className="peta-noprint shrink-0 max-h-[38svh] sm:max-h-[44vh] overflow-x-hidden overflow-y-auto border-t border-current/15 bg-[#16120e] px-2.5 py-2 sm:px-4 sm:py-2.5"
          data-lenis-prevent
        >
          <TimeAxis filters={filters} />
          <div
            className={cn(
              "hidden sm:grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
              timeAxisCollapsed
                ? "grid-rows-[0fr] opacity-0 pointer-events-none"
                : "grid-rows-[1fr] opacity-60"
            )}
            style={{
              gridTemplateRows: timeAxisCollapsed ? "0fr" : "1fr",
            }}
          >
            <div className="min-h-0 overflow-hidden">
              <p className="pt-1.5 text-[10px]">{t.peta.attribution}</p>
            </div>
          </div>
        </div>
      </main>

      <aside
        className={cn(
          "peta-noprint hidden shrink-0 flex-col overflow-hidden bg-[#16120e] pt-14 transition-[width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:flex",
          showEventsAside
            ? "w-[340px] opacity-100 border-l border-current/15"
            : "w-0 opacity-0 border-l-0 pointer-events-none"
        )}
        aria-label={t.peta.list}
      >
        <div
          className={cn(
            "w-[340px] flex flex-col h-full shrink-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
            showEventsAside ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"
          )}
        >
          <RangeEventList events={events} />
        </div>
      </aside>

      {/* Kartu situs versi mobile: lembar bawah solid & lega di atas sumbu waktu */}
      {sheet !== "list" && (
        <div className="peta-noprint md:hidden">
          <SiteCard mobileSheet />
        </div>
      )}

      {/* Lembar bawah daftar peristiwa di layar kecil dengan backdrop solid agar tidak tembus */}
      <AnimatePresence>
        {sheet === "list" && (
          <div className="peta-noprint fixed inset-0 z-40 flex flex-col justify-end lg:hidden">
            <motion.button
              type="button"
              aria-label={t.peta.closeSheet}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheet("none")}
              className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
              tabIndex={-1}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-10 flex max-h-[82svh] flex-col rounded-t-3xl border-t border-white/15 bg-[#16120e] shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label={t.peta.list}
              data-lenis-prevent
            >
              <div className="relative flex shrink-0 items-center justify-center px-4 pb-1 pt-2.5">
                <span className="h-1 w-10 rounded-full bg-white/25" aria-hidden />
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setSheet("none")}
                  className="absolute right-3 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/5 hover:bg-white/15"
                  aria-label={t.peta.closeSheet}
                >
                  <X className="h-4 w-4" aria-hidden />
                </motion.button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <RangeEventList events={events} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <DetailDrawer />
      <TraceDrawer />
    </div>
  );
}
