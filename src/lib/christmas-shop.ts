import { isChristmasShopEnabled } from "./christmas-availability";
import {
  updateGuestState,
  type GuestState,
  type GuestOwnedRow,
} from "./guest-collection";

import {
  christmasOffersAt,
  isChristmasCardId,
  type ChristmasOffer,
} from "./christmas-cards";

export function applyChristmasPurchase(
  state: GuestState,
  offer: ChristmasOffer,
  copyId: string,
  obtainedAt: string,
): GuestState {
  const price = offer.priceZen;

  if (
    !offer.onSale ||
    !isChristmasCardId(offer.card.id) ||
    price === null ||
    !Number.isSafeInteger(price) ||
    price <= 0
  ) {
    throw new Error("Cette carte n'est pas disponible.");
  }

  if (state.rows.some(row => row.card_id === offer.card.id)) {
    throw new Error("Tu possedes deja cette carte.");
  }

  if (state.zen < price) {
    throw new Error("Solde de Zen insuffisant.");
  }

  if (!copyId || state.rows.some(row => row.id === copyId)) {
    throw new Error("Identifiant de carte invalide.");
  }

  const row: GuestOwnedRow = {
    id: copyId,
    card_id: offer.card.id,
    obtained_at: obtainedAt,
    transcended: false,
    awaken_attempted: false,
    customTranscendance: false,
  };

  return {
    ...state,
    zen: state.zen - price,
    rows: [...state.rows, row],
  };
}

export function buyChristmasCard(cardId: string) {
  if (!isChristmasShopEnabled()) {
    throw new Error("Boutique de Noel non ouverte.");
  }

  const offer = christmasOffersAt().find(
    item => item.card.id === cardId
  );

  if (!offer) {
    throw new Error("Carte de Noel introuvable.");
  }

  return updateGuestState(state => ({
    state: applyChristmasPurchase(
      state,
      offer,
      crypto.randomUUID(),
      new Date().toISOString(),
    ),
    result: offer.card,
  }));
}
