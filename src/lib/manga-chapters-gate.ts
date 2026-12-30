// Opt-in explicite : ne jamais appeler les nouveaux RPC avant leur installation.
export const mangaChaptersEnabled = import.meta.env.MODE === "beta2" &&
  import.meta.env["VITE_BETA2_MANGA_CHAPTERS"] === "1";
