
import { z } from "zod";
import { orders } from "../data/mock-data.js";

export const lookupOrderTool = {
  name: "lookup_order",

  config: {
    description:
      "Look up an order using its order ID. Returns order details including customer ID, product, amount and status.",

    inputSchema: {
      orderId: z
        .string()
        .min(1, "Order ID is required")
        .max(50, "Order ID is too long")
        .describe("The order ID, for example ORD-5001"),
    },
  },

  handler: async ({ orderId }: { orderId: string }) => {
    const order = orders.find(
      (item) => item.id.toLowerCase() === orderId.toLowerCase()
    );

    if (!order) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Order ${orderId} was not found.`,
          },
        ],
        isError: true,
      };
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(order, null, 2),
        },
      ],
      structuredContent: order,
    };
  },
};
