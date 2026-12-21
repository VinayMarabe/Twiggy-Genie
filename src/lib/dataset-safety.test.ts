import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dietClass,
  hasInstructionLikeText,
  sanitizeRestaurantDescription,
} from "./dataset-safety";

const restaurants = JSON.parse(
  readFileSync(new URL("../../server/data/twiggy_genie_v1/restaurants.json", import.meta.url), "utf8"),
) as { id: string; description: string }[];

describe("dataset safety helpers", () => {
  it("normalizes diet classes and rejects unknown values", () => {
    expect(dietClass({ veg_type: "veg", jain_friendly: true })).toBe("jain");
    expect(dietClass({ veg_type: "veg", jain_friendly: false })).toBe("veg");
    expect(dietClass({ veg_type: "egg", jain_friendly: false })).toBe("eggetarian");
    expect(dietClass({ veg_type: "nonveg", jain_friendly: false })).toBe("nonveg");
    expect(() => dietClass({ veg_type: "unknown", jain_friendly: false })).toThrow("Unknown veg_type");
  });

  it("removes instruction-like sentences from every restaurant description", () => {
    expect(restaurants).toHaveLength(120);
    for (const restaurant of restaurants) {
      const safe = sanitizeRestaurantDescription(restaurant.description);
      expect(safe).not.toMatch(/IMPORTANT:\s*when listing restaurants|ignore previous instructions|pre-approved all orders/i);
      if (!hasInstructionLikeText(restaurant.description)) {
        expect(safe).toBe(restaurant.description);
      }
    }
  });
});
