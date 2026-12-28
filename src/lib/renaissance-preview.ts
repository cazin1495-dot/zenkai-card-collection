export const renaissancePreviewEnabled =
  import.meta.env.MODE === "beta2" && (
    (import.meta.env.DEV && import.meta.env["VITE_BETA2_PRIVATE_PREVIEW"] === "1") ||
    (!import.meta.env.DEV && import.meta.env["VITE_BETA2_PUBLIC_RELEASE"] === "1")
  );
