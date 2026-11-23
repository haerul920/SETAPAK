"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sortedEvents, type EraId } from "@/data";
import { eraAtYear } from "@/lib/layout";
import { audios, type MediaEntry } from "@/lib/media";
import { scrollStore, useSetapakStore } from "@/lib/store";

const FADE_MS = 1800;

/** Track suasana per masa (docs/ATMOSPHERE.md). Hanya aset berlisensi terbuka dari data/media.json. */
const TRACK_BY_ERA: Record<EraId, string[]> = {
  prasejarah: ["audio-nature", "audio-cave"],
  "seni-cadas": ["audio-cave"],
  klasik: ["audio-gamelan"],
  majapahit: ["audio-gamelan"],
  maritim: ["audio-ocean", "audio-nature"],
  kolonial: ["audio-nature"],
  kemerdekaan: ["audio-gamelan"],
  modern: ["audio-morning", "audio-nature"],
};

function trackFor(era: EraId): MediaEntry | undefined {
  for (const key of TRACK_BY_ERA[era]) {
    const found = audios.filter((a) => a.id.startsWith(key));
    if (found.length) return found[era === "kemerdekaan" ? found.length - 1 : 0];
  }
  return audios[0];
}

/** Default mati. Saat dinyalakan, volume naik perlahan; berganti track dengan cross-fade mengikuti tahun. Hanya on/off tanpa slider volume. */
export function AmbientAudio() {
  const pathname = usePathname();
  const sound = useSetapakStore((s) => s.sound);
  const [era, setEra] = useState<EraId>(() => eraAtYear(sortedEvents, scrollStore.getState().year));
  const current = useRef<HTMLAudioElement | null>(null);
  const currentSrc = useRef<string | null>(null);
  const acRef = useRef<AudioContext | null>(null);

  useEffect(() => scrollStore.subscribe((s) => setEra(eraAtYear(sortedEvents, s.year))), []);

  const track = audios.length ? trackFor(era) : undefined;
  const wanted = sound && track && pathname === "/" ? track.src : null;

  useEffect(() => {
    if (wanted === currentSrc.current) return;
    const fade = (el: HTMLAudioElement, from: number, to: number, done?: () => void) => {
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / FADE_MS);
        el.volume = Math.max(0, Math.min(1, from + (to - from) * p));
        if (p < 1) requestAnimationFrame(step);
        else done?.();
      };
      requestAnimationFrame(step);
    };
    const old = current.current;
    if (old) {
      fade(old, old.volume, 0, () => {
        old.pause();
        old.src = "";
      });
    }
    current.current = null;
    currentSrc.current = wanted;
    if (!wanted) return;
    const el = new Audio(wanted);
    el.loop = true;
    el.volume = 0;
    el.preload = "auto";
    current.current = el;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ac = (acRef.current ??= new AC());
        if (ac.state === "suspended") void ac.resume();
        const srcNode = ac.createMediaElementSource(el);
        const gainNode = ac.createGain();
        // Boost rekaman lapangan yang aslinya pelan agar terdengar jelas dan hangat
        gainNode.gain.value = 1.5;
        srcNode.connect(gainNode).connect(ac.destination);
      }
    } catch {
      /* fallback ke HTMLAudioElement standar dengan volume penuh 1.0 */
    }
    el.play()
      .then(() => fade(el, 0, 1))
      .catch(() => {
        /* autoplay ditolak: tunggu interaksi berikutnya */
      });
  }, [wanted]);

  useEffect(
    () => () => {
      current.current?.pause();
    },
    []
  );

  return null;
}
