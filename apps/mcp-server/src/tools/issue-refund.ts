
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { orders, refunds } from "../data/mock-data.js";

const issueRefundSchema = z.object({
  orderId: z.string().min(1).max(50),

  amount: z
    .number()
    .int("Refund amount must be a whole number of rupees")
    .positive("Refund amount must be greater than zero"),

  reason: z.string().trim().min(5).max(250),

  idempotencyKey: z.string().min(8).max(100),
});

export const issueRefundTool = {
  name: "issue_refund",

  config: {
    description:
      "Simulate a refund for an order. Requires an order ID, amount in INR, reason and unique idempotency key. This tool only records mock refunds and does not move real money.",

    inputSchema: {
      orderId: z.string().min(1).max(50)
        .describe("Order ID, for example ORD-5001"),

      amount: z.number().int().positive()
        .describe("Refund amount in whole INR"),

      reason: z.string().trim().min(5).max(250)
        .describe("Reason for the refund"),

      idempotencyKey: z.string().min(8).max(100)
        .describe("Unique key for this refund request, reused for retries"),
    },
  },

  handler: async (input: {
    orderId: string;
    amount: number;
    reason: string;
    idempotencyKey: string;
  }) => {
    // 1. Validate input.
    const parsed = issueRefundSchema.safeParse(input);

    if (!parsed.success) {
      return {
        content: [{
          type: "text" as const,
          text: "Invalid refund input: " + parsed.error.message,
        }],
        isError: true,
      };
    }

    const { orderId, amount, reason, idempotencyKey } = parsed.data;

    // 2. Find the order.
    const order = orders.find(
      (item) => item.id.toLowerCase() === orderId.toLowerCase()
    );

    if (!order) {
      return {
        content: [{
          type: "text" as const,
          text: `Order ${orderId} was not found.`,
        }],
        isError: true,
      };
    }

    // 3. Check whether this request was already processed.
    const existingRefund = refunds.find(
      (item) => item.idempotencyKey === idempotencyKey
    );

    if (existingRefund) {
      const sameRequest =
        existingRefund.orderId === order.id &&
        existingRefund.amount === amount &&
        existingRefund.reason === reason;

      if (!sameRequest) {
        return {
          content: [{
            type: "text" as const,
            text: "Idempotency key was already used for a different refund request.",
          }],
          isError: true,
        };
      }

      return {
        content: [{
          type: "text" as const,
          text: "This refund request was already processed.",
        }],
        structuredContent: {
          ...existingRefund,
          duplicateRequest: true,
        },
      };
    }

    // 4. Calculate how much has already been refunded.
    const alreadyRefunded = refunds
      .filter((item) => item.orderId === order.id)
      .reduce((total, item) => total + item.amount, 0);

    const remainingAmount = order.amount - alreadyRefunded;

    // 5. Prevent over-refunding.
    if (amount > remainingAmount) {
      return {
        content: [{
          type: "text" as const,
          text: `Refund exceeds the remaining refundable amount of ${remainingAmount} INR.`,
        }],
        isError: true,
      };
    }

    // 6. Record the simulated refund.
    const refund = {
      id: `REF-${randomUUID()}`,
      orderId: order.id,
      amount,
      currency: order.currency,
      reason,
      idempotencyKey,
      status: "SIMULATED" as const,
      createdAt: new Date().toISOString(),
    };

    refunds.push(refund);

    // 7. Return structured result.
    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify(refund, null, 2),
      }],
      structuredContent: {
        ...refund,
        remainingRefundableAmount: remainingAmount - amount,
      },
    };
  },
};
