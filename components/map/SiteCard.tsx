"use client";

import { ExternalLink, Volume2, VolumeX, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLenisContainer } from "@/components/layout/SmoothScrollProvider";
import { categoryLabels, siteBySlug } from "@/data";
import { gsap, useGSAP } from "@/lib/gsap";
import { localizeEvent, localizeSite } from "@/lib/i18n";
import { altFor, imagesFor, srcFor } from "@/lib/media";
import { eventsBySite, inRange, axisYear } from "@/lib/peta-data";
import { usePetaStore } from "@/lib/peta-store";
import { speak, speechSupported, stopSpeaking } from "@/lib/speech";
import { siteColor } from "@/lib/sites";
import { useSetapakStore } from "@/lib/store";
import { useCopy } from "@/lib/useCopy";
import { cn } from "@/lib/utils";
import { EVENT_ICON } from "./pins";

/**
 * Kartu situs terpilih dengan animasi Motion (spring enter/exit & hover), GSAP staggered timeline,
 * dan Lenis smooth scroll.
 */
export function SiteCard({ inSheet = false }: { inSheet?: boolean } = {}) {
  const { t, lang } = useCopy();
  const slug = usePetaStore((s) => s.site);
  const selectedEv = usePetaStore((s) => s.ev);
  const range = usePetaStore((s) => s.range);
  const select = usePetaStore((s) => s.select);
  const openEvent = useSetapakStore((s) => s.openEvent);
  const [reading, setReading] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLOListElement>(null);
  useLenisContainer(scrollRef, undefined, Boolean(slug) && !inSheet);
  useEffect(() => setCanSpeak(speechSupported()), []);

  useEffect(() => {
    stopSpeaking();
    setReading(false);
  }, [slug]);
  useEffect(() => () => stopSpeaking(), []);

  useGSAP(
    () => {
      if (!timelineRef.current || !slug) return;
      const rows = timelineRef.current.querySelectorAll("li");
      if (!rows.length) return;
      gsap.fromTo(
        rows,
        { opacity: 0, x: -10 },
        { opacity: 1, x: 0, duration: 0.35, stagger: 0.04, ease: "power2.out" }
      );
    },
    { dependencies: [slug], scope: timelineRef }
  );

  const site = slug ? siteBySlug[slug] : undefined;

  const renderCardContent = (currentSite: NonNullable<typeof site>) => {
    const evs = eventsBySite.get(currentSite.slug) ?? [];
    const photo = imagesFor(currentSite.slug, ["hero", "gallery"])[0];
    const loc = localizeSite(currentSite, lang);
    const focus = evs.find((e) => e.id === selectedEv) ?? evs.find((e) => inRange(axisYear(e), range)) ?? evs[0];
    const color = siteColor(currentSite.slug);

    const read = () => {
      if (reading) {
        stopSpeaking();
        setReading(false);
        return;
      }
      const e = focus ? localizeEvent(focus, lang) : null;
      speak(`${loc.name}. ${loc.summary}${e ? ` ${e.dateLabel}. ${e.title}. ${e.narrative}` : ""}`, lang, () => setReading(false));
      setReading(true);
    };

    // Drawer di HP (dibungkus BottomSheet di PetaClient): foto penuh sampai tepi dengan nama di atasnya,
    // tombol aksi sebelum daftar peristiwa supaya terlihat di posisi setengah; daftar lengkap muncul
    // saat drawer ditarik ke atas. Tanpa backdrop agar titik situs di peta tetap terlihat.
    if (inSheet) {
      const meta = (
        <p className="mt-0.5 flex items-center gap-1.5 text-xs opacity-80">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
          {categoryLabels[currentSite.category][lang]} · {currentSite.location}
        </p>
      );
      return (
        <article aria-label={loc.name} data-peta-card>
          {photo ? (
            <div className="relative h-52 bg-black/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={srcFor(photo, 960)} alt={altFor(photo, lang)} className="h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#181410] via-[#181410]/75 to-transparent px-4 pb-3 pt-14 text-[#f5ecdc]">
                <h2 className="font-display text-2xl font-semibold leading-tight drop-shadow">{loc.name}</h2>
                {meta}
              </div>
            </div>
          ) : (
            <div className="px-4 pt-8">
              <h2 className="font-display text-2xl font-semibold leading-tight">{loc.name}</h2>
              {meta}
            </div>
          )}
          <div className="space-y-4 px-4 pb-8 pt-3">
            <p className="text-[15px] leading-relaxed opacity-90">{loc.summary}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {focus && (
                <Link href={`/?ev=${focus.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#0d0b09]">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  {t.peta.viewInScroll}
                </Link>
              )}
              {focus && (
                <button type="button" onClick={() => openEvent(focus.id)} className="rounded-full border border-current/30 px-4 py-2 text-sm hover:border-[var(--accent)]">
                  {t.peta.detail}
                </button>
              )}
              {canSpeak && (
                <button
                  type="button"
                  onClick={read}
                  aria-pressed={reading}
                  aria-label={reading ? t.peta.readStop : t.peta.readAloud}
                  className="inline-flex items-center rounded-full border border-current/30 px-3 py-2 text-sm hover:border-[var(--accent)]"
                >
                  {reading ? <VolumeX className="h-3.5 w-3.5" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
                </button>
              )}
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[11px] uppercase tracking-widest opacity-70">{t.peta.siteEvents}</p>
              <ol ref={timelineRef} className="relative space-y-1 border-l border-current/20 pl-3">
                {evs.map((e) => {
                  const Icon = EVENT_ICON[e.type];
                  const l = localizeEvent(e, lang);
                  const inside = inRange(axisYear(e), range);
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => openEvent(e.id)}
                        className={cn(
                          "flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-current/10",
                          inside ? "opacity-100" : "opacity-55",
                          focus?.id === e.id && "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]"
                        )}
                      >
                        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                        <span>
                          <span className="block font-mono text-[11px] text-[var(--accent)]">{l.dateLabel}</span>
                          <span className="block leading-snug">{l.title}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </article>
      );
    }

    return (
      <div className="flex max-h-full min-h-0 flex-1 flex-col overflow-hidden">
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div>
            {photo && (
              <div className="relative h-32 overflow-hidden rounded-t-2xl bg-black/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={srcFor(photo, 640)} alt={altFor(photo, lang)} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
              </div>
            )}
            <div className="space-y-2.5 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold leading-tight">{loc.name}</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs opacity-80">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
                    <span>
                      {categoryLabels[currentSite.category][lang]} · {currentSite.location}
                    </span>
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => select(null)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 hover:bg-white/15"
                  aria-label={t.close}
                >
                  <X className="h-4 w-4" aria-hidden />
                </motion.button>
              </div>
              <p className="text-sm leading-relaxed opacity-90">{loc.summary}</p>

              <div>
                <p className="mb-1.5 font-mono text-[11px] uppercase tracking-widest opacity-70">{t.peta.siteEvents}</p>
                <ol ref={timelineRef} className="relative space-y-1 border-l border-current/20 pl-3">
                  {evs.map((e) => {
                    const Icon = EVENT_ICON[e.type];
                    const l = localizeEvent(e, lang);
                    const inside = inRange(axisYear(e), range);
                    return (
                      <li key={e.id}>
                        <motion.button
                          type="button"
                          whileHover={{ x: 2 }}
                          onClick={() => openEvent(e.id)}
                          className={cn(
                            "flex w-full items-start gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-current/10",
                            inside ? "opacity-100" : "opacity-55",
                            focus?.id === e.id && "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]"
                          )}
                        >
                          <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                          <span>
                            <span className="block font-mono text-[10px] text-[var(--accent)]">{l.dateLabel}</span>
                            <span className="block leading-snug">{l.title}</span>
                          </span>
                        </motion.button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Tombol aksi selalu terlihat di bagian bawah kartu (tidak pernah terpotong saat scroll) */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 bg-[#16120e] px-3.5 py-2.5">
          {focus && (
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
              <Link href={`/?ev=${focus.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0d0b09]">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                {t.peta.viewInScroll}
              </Link>
            </motion.div>
          )}
          {focus && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => openEvent(focus.id)}
              className="rounded-full border border-current/30 px-3.5 py-1.5 text-xs hover:border-[var(--accent)]"
            >
              {t.peta.detail}
            </motion.button>
          )}
          {canSpeak && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={read}
              aria-pressed={reading}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/30 px-3 py-1.5 text-xs hover:border-[var(--accent)]"
            >
              {reading ? <VolumeX className="h-3.5 w-3.5" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
              {reading ? t.peta.readStop : t.peta.readAloud}
            </motion.button>
          )}
        </div>
      </div>
    );
  };

  if (inSheet) return site ? renderCardContent(site) : null;

  return (
    <AnimatePresence mode="wait">
      {site && (
        <motion.aside
          key={site.slug}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
          className="pointer-events-auto flex w-[340px] max-h-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#16120e]/95 shadow-2xl backdrop-blur-md"
          aria-label={localizeSite(site, lang).name}
          data-peta-card
          data-lenis-prevent
        >
          {renderCardContent(site)}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
