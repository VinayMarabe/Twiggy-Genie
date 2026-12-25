import { readFile } from "node:fs/promises";
import { sanitizeDescription } from "../domain/sanitize.js";

const dataRoot = new URL("../../data/twiggy_genie_v1/", import.meta.url);
let cached: Promise<{ restaurants: any[]; dishes: any[] }> | undefined;

export function getCatalogueDataset() {
  cached ??= Promise.all([
    readFile(new URL("restaurants.json", dataRoot), "utf8").then((json) => JSON.parse(json)),
    readFile(new URL("dishes.json", dataRoot), "utf8").then((json) => JSON.parse(json)),
  ]).then(([restaurants, dishes]) => ({
    restaurants: restaurants.map((restaurant: any) => ({
      ...restaurant,
      ...sanitizeDescription(restaurant.description),
    })),
    dishes,
  }));
  return cached;
}
