
import { z } from "zod";
import { customers } from "../data/mock-data.js";

export const getCustomerTool = {
  name: "get_customer",

  config: {
    description:
      "Retrieve customer information using a customer ID. Returns the customer's name, email and phone number.",

    inputSchema: {
      customerId: z
        .string()
        .min(1, "Customer ID is required")
        .max(50, "Customer ID is too long")
        .describe("The customer ID, for example CUST-1001"),
    },
  },

  handler: async ({ customerId }: { customerId: string }) => {
    const customer = customers.find(
      (item) =>
        item.id.toLowerCase() === customerId.toLowerCase()
    );

    if (!customer) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Customer ${customerId} was not found.`,
          },
        ],
        isError: true,
      };
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(customer, null, 2),
        },
      ],
      structuredContent: customer,
    };
  },
};
