// Activation publique distincte. Ne pas modifier le gate Renaissance ici.
export const mangaPreviewEnabled =
  import.meta.env.MODE === "beta2" &&
  import.meta.env.DEV &&
  import.meta.env["VITE_BETA2_MANGA_PREVIEW"] === "1";
