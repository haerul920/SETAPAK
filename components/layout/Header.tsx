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

const KAWUNG_ANGLES = [45, 135, 225, 315];

/** Lambang SETAPAK: motif batik kawung, empat kelopak menghadap empat penjuru waktu (sama dengan app/icon.svg). */
function SetapakMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#16120e" stroke="#e7b75f" strokeWidth="2" strokeOpacity="0.45" />
      {KAWUNG_ANGLES.map((a) => (
        <g key={a} transform={`rotate(${a} 32 32)`}>
          <ellipse cx="32" cy="18.5" rx="7.2" ry="11" fill="#e7b75f" />
          <ellipse cx="32" cy="17" rx="1.6" ry="3.4" fill="#16120e" />
        </g>
      ))}
      <circle cx="32" cy="32" r="3.2" fill="#f7d788" />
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
