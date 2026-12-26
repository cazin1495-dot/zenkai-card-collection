// Local-only feature gate. Production activation is a separate reviewed change.
export const renaissancePreviewEnabled =
  import.meta.env.MODE === "beta2" &&
  import.meta.env.DEV &&
  import.meta.env["VITE_BETA2_PRIVATE_PREVIEW"] === "1";
