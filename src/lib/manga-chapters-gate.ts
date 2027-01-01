// Opt-in explicite : ne jamais appeler les nouveaux RPC avant leur installation.
export const mangaChaptersEnabled = import.meta.env.MODE === "beta2" &&
  import.meta.env["VITE_BETA2_MANGA_CHAPTERS"] === "1";
export const mangaApotheoseEnabled = mangaChaptersEnabled && import.meta.env["VITE_BETA2_MANGA_SLOTS"] === "1" && import.meta.env["VITE_BETA2_MANGA_AWAKENING"] === "1" && import.meta.env["VITE_BETA2_MANGA_APOTHEOSE"] === "1";

export const mangaEterniteEnabled = mangaApotheoseEnabled && import.meta.env["VITE_BETA2_MANGA_ETERNITE"] === "1";
