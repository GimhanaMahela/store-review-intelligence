"use client";

import clsx from "clsx";
import { Package } from "lucide-react";
import { useState } from "react";

/**
 * A product picture served by the store itself, or a plain icon when there is
 * none or it does not load. Use an empty alt when the product name is beside it.
 */
export function ProductImage({ src, alt = "", className }: { src: string | null; alt?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const box = clsx("shrink-0 rounded-lg border border-slate-200 bg-slate-50", className);
  if (!src || failed) {
    return (
      <span className={clsx(box, "grid place-items-center text-slate-300")} aria-hidden>
        <Package className="size-2/5" />
      </span>
    );
  }
  return (
    // A plain <img>: next/image would make our server fetch URLs chosen by the store.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-product-image
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={clsx(box, "object-cover")}
      onError={() => setFailed(true)}
      // The picture can fail before React is ready, when onError is missed.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(true);
      }}
    />
  );
}
