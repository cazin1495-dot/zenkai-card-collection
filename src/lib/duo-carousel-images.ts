const images: Record<string, string> = {
  "/Duo héroïque au vortex cosmique.png": "/duo-carousel/d334b295c534c80d.webp",
  "/carte duo.png": "/duo-carousel/a263f8a4d227a973.webp",
  "/carte duo.webp": "/duo-carousel/7767f4c3110fde85.webp",
  "/carte unique duo.png": "/duo-carousel/5446e5af879037e0.webp",
  "/duo mha.jpg": "/duo-carousel/99b53328cb6cd5d3.webp",
  "/duo-akaza-rengoku-hd.webp": "/duo-carousel/859f693f74ce27bc.webp",
  "/duo-asta-yuno-hd.webp": "/duo-carousel/ab826df3977a273a.webp",
  "/duo-cloud-zack-hd.webp": "/duo-carousel/d8d6d7efc4157f1b.webp",
  "/duo-david-lucy-hd.webp": "/duo-carousel/1bd766c6d1eeffb9.webp",
  "/duo-deku-katsuki.webp": "/duo-carousel/3bdbf33f4c19f0f1.webp",
  "/duo-draken-mikey-hd.webp": "/duo-carousel/3cdd1adbcf60287d.webp",
  "/duo-escanor-merlin.webp": "/duo-carousel/3e2768dd95f891d3.webp",
  "/duo-gabimaru-sagiri-hd.webp": "/duo-carousel/cbf3a9531edd2f5c.webp",
  "/duo-goku-vegeta.webp": "/duo-carousel/6d2fb88d1171048f.webp",
  "/duo-gon-kirua.webp": "/duo-carousel/b6e757d5a6e3d612.webp",
  "/duo-isagi-bachira-hd.webp": "/duo-carousel/a1990878dea57f8c.webp",
  "/duo-kaneki-rize-v2.webp": "/duo-carousel/99e84409267917db.webp",
  "/duo-light-l-hd.webp": "/duo-carousel/ab4b6e36919452b1.webp",
  "/duo-luffy-zoro.webp": "/duo-carousel/bc9853d7386b8b2c.webp",
  "/duo-maomao-jinshi-hd.webp": "/duo-carousel/745b6c2a60393232.webp",
  "/duo-meliodas-ban.webp": "/duo-carousel/1f3c87ceb4983872.webp",
  "/duo-mha-v2.webp": "/duo-carousel/19af5da3c1913de7.webp",
  "/duo-naruto-sasuke.webp": "/duo-carousel/d4099bdaf3bcce36.webp",
  "/duo-shawn-aiden-hd.webp": "/duo-carousel/98018c4a40d68a95.webp",
  "/duo-tanjiro-nezuko.webp": "/duo-carousel/5009954a2632cba9.webp",
  "/duo-tohru-kyo.webp": "/duo-carousel/327077015ed1f274.webp",
  "/duo-tokyo-ghoul.webp": "/duo-carousel/2e57a696f0370816.webp",
  "/duo_20h_C3_A9ro_C3_AFque_20au_20vortex_20cosmique.webp": "/duo-carousel/f1b89276399b5a7d.webp",
  "/pack duo.png": "/duo-carousel/9d296f559d92993b.webp",
  "/pack duo.webp": "/duo-carousel/d4594a176c7b1ad8.webp"
};

export function duoCarouselImage(
  source: string | null | undefined
): string {
  if (!source) return "";

  try {
    const origin = typeof window !== "undefined"
      ? window.location.origin
      : "https://zenkai-beta-2.cazin1495.workers.dev";

    const url = new URL(source, origin);

    if (url.origin !== origin) return source;

    return images[decodeURIComponent(url.pathname)] ?? source;
  } catch {
    return source;
  }
}
