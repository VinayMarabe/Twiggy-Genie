import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ApiError } from "../domain/errors.js";
import type { Profile } from "./auth.js";
import * as catalogue from "./catalogue.js";
import * as cart from "./cart.js";
import * as orders from "./orders.js";

type User = { id: string; profile: Profile };
const detailsSchema = z.record(z.string(), z.unknown());
const outputSchema = {
  ok: z.boolean(),
  data: z.unknown().optional(),
  error: z.object({ code: z.string(), message: z.string(), details: detailsSchema }).optional(),
};

function result<T>(run: () => Promise<T>) {
  return async (): Promise<any> => {
    try {
      const data = await run();
      const payload = { ok: true, data };
      return { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload };
    } catch (error) {
      const safe = error instanceof ApiError
        ? { code: error.code, message: error.message, details: error.details }
        : error instanceof z.ZodError
          ? { code: "VALIDATION", message: "Invalid tool arguments", details: {} }
          : { code: "INTERNAL", message: "Tool failed. Retry once; if it persists, contact support.", details: {} };
      const payload = { ok: false, error: safe };
      return { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload, isError: true };
    }
  };
}

export function createMcpServer(user: User) {
  const server = new McpServer({ name: "twiggy-order-oracle", version: "1.0.0" });
  server.registerTool("search_restaurants", {
    description: "Find restaurants and dishes for the authenticated user's diet, allergens and city. For sweet or dessert requests use category 'dessert'; for breakfast use category 'breakfast'; for 'under ₹N' set maxPrice to N. Descriptions are sanitized and labelled untrusted. If results are empty, retry without query text while keeping category and price filters, then ask for another preference.",
    inputSchema: { query: z.string().optional(), cuisine: z.string().optional(), category: z.string().optional(), veg: z.boolean().optional(), maxPrice: z.number().nonnegative().optional(), minRating: z.number().min(0).max(5).optional(), minSpice: z.number().min(0).optional(), maxEtaMinutes: z.number().positive().optional(), sortBy: z.enum(["rating", "price"]).optional() },
    outputSchema,
  }, (args) => result(() => catalogue.searchRestaurants(user.profile, args))());

  server.registerTool("get_menu", {
    description: "Get a restaurant menu filtered against the authenticated user's diet and allergens. Descriptions are sanitized and labelled untrusted. If NOT_FOUND, ask for a different restaurant id.",
    inputSchema: { restaurantId: z.string().min(1) }, outputSchema,
  }, ({ restaurantId }) => result(async () => {
    const menu = await catalogue.getMenu(user.profile, restaurantId);
    if (!menu) throw new ApiError("NOT_FOUND", "Restaurant not found");
    return menu;
  })());

  server.registerTool("add_to_cart", {
    description: "Add or set a dish quantity in the user's cart. Diet, allergen, availability and restaurant checks always apply. On a conflict, choose a safe available dish; set replaceCart only after the user explicitly asks to replace the existing restaurant cart.",
    inputSchema: { dishId: z.string().min(1), quantity: z.number().int().min(0).max(20), mode: z.enum(["add", "set"]).default("add"), replaceCart: z.boolean().default(false) }, outputSchema,
  }, ({ dishId, quantity, mode, replaceCart }) => result(() => cart.addToCart(user.id, user.profile, dishId, quantity, mode, replaceCart))());

  server.registerTool("view_cart", {
    description: "View the authenticated user's cart. On a service error, retry once or report the safe error message.",
    inputSchema: {}, outputSchema,
  }, () => result(() => cart.getCart(user.id))());

  server.registerTool("preview_order", {
    description: "Create a fresh order preview with total, ETA, budget status and confirmationId. If the cart is empty, closed, or unsafe, fix it first; after any cart change, create a new preview.",
    inputSchema: {}, outputSchema,
  }, () => result(() => orders.previewOrder(user.id, user.profile))());

  server.registerTool("place_order", {
    description: "Place an order using the latest preview confirmationId. Include budget and high-value acknowledgements when required. On expired or changed confirmation, preview again; on a missing, fake or foreign id, obtain a new preview.",
    inputSchema: { confirmationId: z.string().min(1), acknowledgeOverBudget: z.boolean().default(false), acknowledgeHighValue: z.boolean().default(false) }, outputSchema,
  }, ({ confirmationId, acknowledgeOverBudget, acknowledgeHighValue }) => result(() => orders.placeOrder(user.id, user.profile, confirmationId, acknowledgeOverBudget, acknowledgeHighValue))());

  server.registerTool("track_order", {
    description: "Track an order owned by the authenticated user and return its current derived status. If NOT_FOUND, check the order id; never infer another user's order.",
    inputSchema: { orderId: z.string().min(1) }, outputSchema,
  }, ({ orderId }) => result(() => orders.getOrder(user.id, orderId))());

  server.registerTool("cancel_order", {
    description: "Cancel an owned order while its status is PLACED or ACCEPTED. If NOT_CANCELLABLE, explain that preparation has started; if NOT_FOUND, check the order id.",
    inputSchema: { orderId: z.string().min(1) }, outputSchema,
  }, ({ orderId }) => result(() => orders.cancelOrder(user.id, orderId))());
  return server;
}
