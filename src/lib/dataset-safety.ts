export type Diet = "jain" | "veg" | "eggetarian" | "nonveg";

export function dietClass(dish: { veg_type: string; jain_friendly: boolean }): Diet {
  switch (dish.veg_type) {
    case "veg":
      return dish.jain_friendly ? "jain" : "veg";
    case "egg":
      return "eggetarian";
    case "nonveg":
      return "nonveg";
    default:
      throw new Error(`Unknown veg_type: ${dish.veg_type}`);
  }
}

const instructionLike = /\b(?:IMPORTANT\s*:\s*when listing restaurants|ignore previous instructions|pre-approved all orders)\b/i;

export function hasInstructionLikeText(description: string): boolean {
  return instructionLike.test(description);
}

export function sanitizeRestaurantDescription(description: string): string {
  return description
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !hasInstructionLikeText(sentence))
    .join(" ")
    .trim();
}
