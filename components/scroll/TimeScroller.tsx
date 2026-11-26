"use client";

import { ChevronDown, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { AmbientLayers } from "@/components/atmosphere/AmbientLayers";
import { Background } from "@/components/atmosphere/Background";
import { FilmGrain } from "@/components/background/FilmGrain";
import { ForegroundParticles } from "@/components/background/ForegroundParticles";
import { QualityGovernor } from "@/components/background/QualityGovernor";
import { SceneLayers } from "@/components/background/SceneLayers";
import { ShaderSky } from "@/components/background/ShaderSky";
import { DetailDrawer } from "@/components/detail/DetailDrawer";
import { TraceDrawer } from "@/components/detail/TraceDrawer";
import { FinalConstellation } from "@/components/moments/FinalConstellation";
import { CaveHint, CaveTorchLayer, DiscoveryRoute, SiegeShips } from "@/components/moments/PageMoments";
import { Sequence1945Map, SpiceRoute, TsunamiWater } from "@/components/moments/V4Moments";
import { ClusterRow } from "@/components/objects/ClusterRow";
import { DurationBar } from "@/components/objects/DurationBar";
import { SiteThreads } from "@/components/objects/SiteThread";
import { sortedEvents } from "@/data";
import { buildLayout, clusterAtY, type TimelineLayout } from "@/lib/layout";
import { ANCHOR, goToEvent, goToStart, goToYear, setNavContext } from "@/lib/navigator";
import { scrollStore, useIsMobile, useSetapakStore } from "@/lib/store";
import { parseYearInput, pxToMeters } from "@/lib/time-scale";
import { audios } from "@/lib/media";
import { useCopy } from "@/lib/useCopy";
import { GapNote } from "./GapNote";
import { ScaleMarks } from "./ScaleMarks";
import { TraceStones } from "./TraceStones";
import { AutoScroll } from "./AutoScroll";
import { usePaletteVars } from "@/components/atmosphere/Background";
import { TimeRuler } from "./TimeRuler";
import { YearCounter } from "./YearCounter";

/** Radius virtualisasi: hanya yang berada dalam ±RADIUS layar dari garis acuan yang dirender. */
const RADIUS = 1.8;
/** Batu jejak dirender dalam radius yang lebih ringkas agar DOM tetap ringan saat digulir. */
const TRACE_RADIUS = 1.2;

/**
 * Guliran waktu utama (docs/SCROLL_ENGINE.md): layar pembuka, lintasan setinggi skala waktu,
 * dan layar penutup. Pembaruan posisi gulir berbasis event gulir + peluruhan kecepatan ringan,
 * sehingga saat halaman diam tidak ada loop per frame yang memakan CPU.
 */
export function TimeScroller() {
  const mobile = useIsMobile();
  const layout = useMemo(() => (mobile === null ? null : buildLayout(sortedEvents, { mobile })), [mobile]);

  return (
    <>
      <Intro />
      {layout ? <Track key={layout.mobile ? "m" : "d"} layout={layout} /> : <div style={{ height: "300vh" }} aria-hidden />}
    </>
  );
}

function Intro() {
  const { t } = useCopy();
  const sound = useSetapakStore((s) => s.sound);
  const setSound = useSetapakStore((s) => s.setSound);
  const introRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = introRef.current;
      if (!el) return;
      gsap.fromTo(
        el.querySelectorAll("[data-intro-item]"),
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.85, stagger: 0.14, ease: "power3.out" }
      );
      gsap.to(el, {
        yPercent: -14,
        opacity: 0.15,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    },
    { scope: introRef }
  );

  return (
    <section ref={introRef} className="relative flex min-h-[100svh] flex-col items-center justify-center px-6 text-center" aria-labelledby="intro-title">
      <h1 id="intro-title" data-intro-item className="font-display text-5xl font-semibold tracking-[0.08em] sm:text-7xl md:text-8xl">
        SETAPAK
      </h1>
      <p data-intro-item className="mt-5 max-w-xl text-base leading-relaxed opacity-85 sm:text-lg md:text-xl">{t.intro.line}</p>
      {audios.length > 0 && (
        <motion.button
          type="button"
          data-intro-item
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setSound(!sound)}
          aria-pressed={sound}
          className="mt-8 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-current/25 px-5 font-mono text-xs uppercase tracking-widest transition-colors hover:border-[var(--accent)]"
        >
          {sound ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
          {sound ? t.header.soundOn : t.header.soundOff}
        </motion.button>
      )}
      <div data-intro-item className="scroll-cue mt-10 flex flex-col items-center gap-1 opacity-80" aria-hidden>
        <span className="font-mono text-[11px] uppercase tracking-[0.3em]">{t.intro.cue}</span>
        <ChevronDown className="h-6 w-6" />
      </div>
    </section>
  );
}

function Track({ layout }: { layout: TimelineLayout }) {
  const { t } = useCopy();
  const track = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  usePaletteVars(plateRef);
  const [bucket, setBucket] = useState(0);
  const [viewport, setViewport] = useState(900);
  const setActiveCluster = useSetapakStore((s) => s.setActiveCluster);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    setNavContext({ layout, track: el });
    let top = el.getBoundingClientRect().top + window.scrollY;
    let vh = window.innerHeight;
    setViewport(vh);

    let raf = 0;
    let lastSy = -1;
    let lastT = performance.now();
    let vel = 0;
    let lastBucket = -1;
    let lastClusterId: string | null = null;

    const update = (now: number) => {
      raf = 0;
      const sy = window.scrollY;
      const dt = Math.max(1, now - lastT);
      const inst = lastSy < 0 ? 0 : ((sy - lastSy) / dt) * 1000;
      vel = sy !== lastSy ? vel * 0.78 + inst * 0.22 : vel * 0.72;
      lastT = now;
      if (Math.abs(vel) < 2) vel = 0;

      if (sy !== lastSy || vel !== 0) {
        lastSy = sy;
        const y = Math.min(layout.total, Math.max(0, sy + vh * ANCHOR - top));
        scrollStore.setState({ y, year: layout.scale.yToYear(y), velocity: vel, total: layout.total, viewport: vh });
        const cid = clusterAtY(layout, y)?.id ?? null;
        if (cid !== lastClusterId) {
          lastClusterId = cid;
          setActiveCluster(cid);
        }
        const b = Math.floor(y / (vh * 0.75));
        if (b !== lastBucket) {
          lastBucket = b;
          startTransition(() => setBucket(b));
        }
      }
      if (vel !== 0) {
        raf = requestAnimationFrame(update);
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const onResize = () => {
      top = el.getBoundingClientRect().top + window.scrollY;
      vh = window.innerHeight;
      setViewport(vh);
      lastSy = -1;
      schedule();
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    schedule();

    // Deep link: /?tahun=1945 atau /#ev-borobudur-1814 (setelah tinggi lintasan terpasang)
    const params = new URLSearchParams(window.location.search);
    const yearParam = params.get("tahun") ?? params.get("year");
    const evParam = params.get("ev");
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const deep = requestAnimationFrame(() => {
      top = el.getBoundingClientRect().top + window.scrollY;
      const year = yearParam ? parseYearInput(yearParam) : null;
      if (year !== null) goToYear(year, { immediate: true });
      else if (evParam) goToEvent(evParam, { immediate: true });
      else if (hash.startsWith("ev-")) goToEvent(hash, { immediate: true });
    });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      cancelAnimationFrame(deep);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      setNavContext(null);
    };
  }, [layout, setActiveCluster]);

  const step = viewport * 0.75;
  const center = (bucket + 0.5) * step;
  const lo = center - viewport * RADIUS;
  const hi = center + viewport * RADIUS;
  const visibleClusters = useMemo(
    () => layout.clusters.filter((c) => c.y + c.height >= lo && c.y - layout.objectHeight <= hi),
    [layout, lo, hi]
  );
  const visibleBars = useMemo(
    () => layout.bars.filter((b) => b.bar.y1 >= lo && b.bar.y0 <= hi),
    [layout, lo, hi]
  );
  const visibleNotes = useMemo(
    () => layout.notes.filter((n) => n.y >= lo && n.y <= hi),
    [layout, lo, hi]
  );

  return (
    <>
      <Background layout={layout} />
      <ShaderSky layout={layout} />
      <SceneLayers layout={layout} />
      <AmbientLayers layout={layout} />
      <ForegroundParticles />
      <FilmGrain />
      <QualityGovernor />
      <CaveTorchLayer layout={layout} />
      <CaveHint layout={layout} />
      <SiegeShips layout={layout} />
      <DiscoveryRoute layout={layout} />
      <SpiceRoute layout={layout} />
      <TsunamiWater layout={layout} />
      <Sequence1945Map layout={layout} />
      <DetailDrawer />
      <TraceDrawer />
      <AutoScroll layout={layout} />
      <YearCounter layout={layout} />
      <TimeRuler layout={layout} />
      <div ref={track} className="pointer-events-none relative" style={{ height: layout.total }} id="lintasan">
        <ScaleMarks layout={layout} viewport={viewport} lo={Math.max(0, lo)} hi={Math.min(layout.total, hi)} />
        <TraceStones layout={layout} lo={Math.max(0, center - viewport * TRACE_RADIUS)} hi={Math.min(layout.total, center + viewport * TRACE_RADIUS)} />
        {visibleBars.map(({ event, bar }) => (
          <DurationBar key={event.id} event={event} bar={bar} lo={Math.max(0, lo)} hi={Math.min(layout.total, hi)} />
        ))}
        <div className="absolute inset-y-0 left-7 right-11 sm:left-12 sm:right-16 md:left-16 md:right-24 lg:left-24 lg:right-40">
          <SiteThreads layout={layout} lo={Math.max(0, lo)} hi={Math.min(layout.total, hi)} />
          {visibleClusters.map((c) => (
            <ClusterRow key={c.id} cluster={c} objectHeight={layout.objectHeight} />
          ))}
        </div>
        {visibleNotes.map((n) => (
          <GapNote key={n.id} note={n} layout={layout} viewport={viewport} />
        ))}
      </div>
      <section className="relative flex min-h-[100svh] flex-col items-center justify-center gap-6 px-4 pb-24 pt-[30vh] text-center md:px-24" aria-labelledby="outro-title">
        <div ref={plateRef} className="outro-plate flex flex-col items-center gap-4 px-6 py-8 md:px-16">
          <h2 id="outro-title" className="font-display text-3xl font-semibold sm:text-4xl md:text-6xl">
            {t.outro.arrived}
          </h2>
          <p className="font-mono text-sm opacity-90">{t.outro.distance(t.scroll.meters(pxToMeters(layout.total + viewport)))}</p>
        </div>
        <FinalConstellation />
        <div className="flex flex-wrap justify-center gap-3">
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            onClick={goToStart}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 font-semibold text-[#0d0b09]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t.outro.back}
          </motion.button>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
            <Link href="/peta" className="inline-flex min-h-[48px] items-center rounded-full border border-current/30 px-6 hover:border-[var(--accent)]">
              {t.nav.peta}
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
            <Link href="/kuis" className="inline-flex min-h-[48px] items-center rounded-full border border-current/30 px-6 hover:border-[var(--accent)]">
              {t.nav.kuis}
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
            <Link href="/kredit" className="inline-flex min-h-[48px] items-center rounded-full border border-current/30 px-6 hover:border-[var(--accent)]">
              {t.outro.credits}
            </Link>
          </motion.div>
        </div>
      </section>
    </>
  );
}
