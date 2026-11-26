"use client";

import { useEffect, useState } from "react";

/**
 * Lapisan 5: vignette radial lembut dan film grain halus statis. Vignette melemah
 * sendiri di masa terang (html[data-tone="light"]).
 */
export function FilmGrain() {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 192;
    const g = c.getContext("2d");
    if (!g) return;
    const img = g.createImageData(192, 192);
    let seed = 12345;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    setUri(c.toDataURL("image/png"));
  }, []);

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 z-[25]"
        style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 56%, rgba(0,0,0,var(--vig, 0.38)) 100%)" }}
        aria-hidden
        data-vignette
      />
      {uri && (
        <div className="pointer-events-none fixed inset-0 z-[25] overflow-hidden" aria-hidden data-grain>
          <div
            className="absolute inset-0 opacity-[0.038]"
            style={{ backgroundImage: `url(${uri})`, backgroundSize: "192px 192px" }}
          />
        </div>
      )}
    </>
  );
}
