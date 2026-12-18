import { beforeEach, describe, expect, it, vi } from "vitest";
import { publishBeta2Sale } from "./market.beta2";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ rpc }) }));

describe("Beta2 fixed sale duration", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const copyId = "22222222-2222-4222-8222-222222222222";
  beforeEach(() => {
    localStorage.clear();
    rpc.mockReset();
    rpc.mockResolvedValue({ data: {}, error: null });
  });
  it.each([60, 360, 720, 1440, 2880])("transmits duration %i", async duration => {
    await publishBeta2Sale(userId, copyId, 100, duration);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("create_market_listing", {
      _copy_id: copyId, _price: 100, _duration_minutes: duration,
      _request_id: expect.any(String),
    });
  });
  it("defaults to 24 hours", async () => {
    await publishBeta2Sale(userId, copyId, 100);
    expect(rpc).toHaveBeenCalledWith("create_market_listing", expect.objectContaining({ _duration_minutes: 1440 }));
  });
  it.each([0, -60, 61, 1441, 2881, NaN, Infinity])("rejects invalid duration %s", async duration => {
    await expect(publishBeta2Sale(userId, copyId, 100, duration)).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
