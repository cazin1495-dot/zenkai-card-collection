export function christmasShopAllowed(
  development: boolean,
  enabled: unknown,
): boolean {
  return development || enabled === "true";
}

export function isChristmasShopEnabled(): boolean {
  return christmasShopAllowed(
    import.meta.env.DEV,
    import.meta.env["VITE_CHRISTMAS_SHOP_ENABLED"],
  );
}
