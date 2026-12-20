import { describe, it, expect } from "vitest";
import { CHRISTMAS_OFFERS, CHRISTMAS_SWITCH_AT, CHRISTMAS_THIRD_SWITCH_AT, christmasOffersAt } from "./christmas-cards";

describe('Christmas shop rotation', () => {
  const ids = (start: number) => Array.from({ length: 8 }, (_, i) => 'noel-' + String(start + i).padStart(3, '0'));
  it('keeps old offers before midnight', () => {
    expect(christmasOffersAt(CHRISTMAS_SWITCH_AT - 1).map(o => o.card.id)).toEqual(ids(1));
  });
  it('switches exactly at midnight', () => {
    expect(christmasOffersAt(CHRISTMAS_SWITCH_AT).map(o => o.card.id)).toEqual(ids(9));
  });
  it('keeps second rotation until third midnight', () => {
    expect(christmasOffersAt(CHRISTMAS_THIRD_SWITCH_AT - 1).map(o => o.card.id)).toEqual(ids(9));
  });
  it('switches to third rotation exactly at midnight', () => {
    expect(christmasOffersAt(CHRISTMAS_THIRD_SWITCH_AT).map(o => o.card.id)).toEqual(ids(17));
  });
  it('never rotates back', () => {
    expect(christmasOffersAt(CHRISTMAS_THIRD_SWITCH_AT + 864000000).map(o => o.card.id)).toEqual(ids(17));
  });
  it('preserves all twenty-four mythical cards', () => {
    expect(CHRISTMAS_OFFERS.map(o => o.card.id)).toEqual([...ids(1), ...ids(9), ...ids(17)]);
    expect(CHRISTMAS_OFFERS.every(o => o.card.rarity === 'mythique')).toBe(true);
  });
});
