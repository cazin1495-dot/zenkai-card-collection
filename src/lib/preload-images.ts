const pendingImages = new Map<string, HTMLImageElement>();

export function preloadImages(
  sources: readonly string[],
  priority: "high" | "auto" = "auto",
) {
  if (typeof Image === "undefined") return;

  for (const src of new Set(sources)) {
    if (!src || pendingImages.has(src)) continue;

    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = priority;

    const finish = () => {
      pendingImages.delete(src);
      image.onload = null;
      image.onerror = null;
    };

    image.onload = finish;
    image.onerror = finish;

    pendingImages.set(src, image);
    image.src = src;
  }
}
