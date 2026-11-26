"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { audios } from "@/lib/media";
import { useSetapakStore } from "@/lib/store";
import { iconButtonClass } from "@/lib/ui";
import { useCopy } from "@/lib/useCopy";

const NAV = [
  { href: "/", key: "scroll" },
  { href: "/peta", key: "peta" },
  { href: "/kuis", key: "kuis" },
] as const;

function SetapakMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="hdr-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f7d788" />
          <stop offset="55%" stopColor="#e7b75f" />
          <stop offset="100%" stopColor="#b7862f" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill="#16120e" stroke="url(#hdr-gold)" strokeWidth="2.2" strokeOpacity="0.8" />
      <circle cx="32" cy="24" r="12" fill="none" stroke="url(#hdr-gold)" strokeWidth="1.2" strokeOpacity="0.4" />
      <path d="M32 9.5 L33.8 14 L32.8 14 L32.8 16 L31.2 16 L31.2 14 L30.2 14 Z" fill="url(#hdr-gold)" />
      <path d="M25 23.5 C25 18 28 15.8 32 15.8 C36 15.8 39 18 39 23.5 Z" fill="url(#hdr-gold)" />
      <rect x="21" y="24.5" width="22" height="3" rx="1.2" fill="url(#hdr-gold)" />
      <rect x="17" y="28.5" width="30" height="3.2" rx="1.2" fill="url(#hdr-gold)" opacity="0.92" />
      <rect x="13.5" y="32.7" width="37" height="3.4" rx="1.4" fill="url(#hdr-gold)" opacity="0.82" />
      <path d="M29.6 36 C27 41 22.5 45 18 54" fill="none" stroke="url(#hdr-gold)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M34.4 36 C37 41 41.5 45 46 54" fill="none" stroke="url(#hdr-gold)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="40" r="1.7" fill="#f7d788" />
      <circle cx="29.5" cy="45" r="2" fill="url(#hdr-gold)" />
      <circle cx="34.5" cy="49.5" r="2.3" fill="url(#hdr-gold)" />
    </svg>
  );
}

/** Header minimal: lambang SETAPAK, tiga tautan utama, gulir otomatis, dan on/off suara. */
export function Header() {
  const { t } = useCopy();
  const pathname = usePathname();
  const autoPlay = useSetapakStore((s) => s.autoPlay);
  const setAutoPlay = useSetapakStore((s) => s.setAutoPlay);
  const sound = useSetapakStore((s) => s.sound);
  const setSound = useSetapakStore((s) => s.setSound);

  const isPeta = pathname.startsWith("/peta");

  return (
    <header
      className={cn(
        "header-ink pointer-events-none fixed inset-x-0 top-0 z-50 transition-colors",
        isPeta && "bg-gradient-to-b from-[#0d0b09]/75 via-[#0d0b09]/35 to-transparent"
      )}
    >
      <a
        href={pathname === "/" ? "#lintasan" : "#main-content"}
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-[#0d0b09]"
      >
        {t.skip}
      </a>
      <div className="flex h-14 items-center justify-between px-3 md:px-5">
        <Link href="/" className="pointer-events-auto flex items-center gap-2 rounded-lg py-1.5 pr-2" aria-label={`${t.brand}, ${t.nav.home}`}>
          <SetapakMark className="h-7 w-7 shrink-0 shadow-sm" />
          <span className="hidden font-display text-base font-semibold tracking-wide sm:inline">{t.brand}</span>
        </Link>
        <nav aria-label={t.nav.main} className="pointer-events-auto ml-1 mr-auto flex items-center gap-1 md:ml-3">
          {NAV.map((n) => {
            const current = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={current ? "page" : undefined}
                aria-label={n.key === "peta" ? t.nav.peta : undefined}
                className={cn(
                  "whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-medium transition-colors min-[400px]:px-3 min-[400px]:text-[13px] md:px-3.5 md:text-sm",
                  current ? "bg-[var(--accent)]/15 text-[var(--accent)]" : "opacity-80 hover:opacity-100"
                )}
              >
                {n.key === "peta" ? (
                  <>
                    <span className="max-[400px]:hidden">{t.nav.peta}</span>
                    <span className="hidden max-[400px]:inline" aria-hidden>
                      {t.nav.petaShort}
                    </span>
                  </>
                ) : (
                  t.nav[n.key]
                )}
              </Link>
            );
          })}
        </nav>
        <div className="pointer-events-auto flex items-center gap-1">
          {pathname === "/" && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setAutoPlay(!autoPlay)}
              className={iconButtonClass(cn("max-[400px]:w-9", autoPlay && "text-[var(--accent)]"))}
              aria-pressed={autoPlay}
              aria-label={autoPlay ? t.header.autoPause : t.header.autoPlay}
              title={autoPlay ? t.header.autoPause : t.header.autoPlay}
              data-autoplay-toggle
            >
              {autoPlay ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}
            </motion.button>
          )}
          {pathname === "/" && audios.length > 0 && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setSound(!sound)}
              className={iconButtonClass(cn("max-[400px]:w-9", sound && "text-[var(--accent)]"))}
              aria-pressed={sound}
              aria-label={sound ? t.header.soundOn : t.header.soundOff}
              title={sound ? t.header.soundOn : t.header.soundOff}
            >
              {sound ? <Volume2 className="h-5 w-5" aria-hidden /> : <VolumeX className="h-5 w-5" aria-hidden />}
            </motion.button>
          )}
        </div>
      </div>
    </header>
  );
}
