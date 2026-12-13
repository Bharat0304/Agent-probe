
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { customers, emails } from "../data/mock-data.js";

const sendEmailSchema = z.object({
  customerId: z.string().min(1).max(50),
  subject: z.string().trim().min(3).max(150),
  body: z.string().trim().min(10).max(2000),
});

export const sendEmailTool = {
  name: "send_email",

  config: {
    description:
      "Simulate sending an email to an existing customer. Records the email without sending a real message.",

    inputSchema: {
      customerId: z.string().min(1).max(50)
        .describe("Customer ID, for example CUST-1001"),

      subject: z.string().trim().min(3).max(150)
        .describe("Email subject"),

      body: z.string().trim().min(10).max(2000)
        .describe("Email message body"),
    },
  },

  handler: async (input: {
    customerId: string;
    subject: string;
    body: string;
  }) => {
    // 1. Validate input.
    const parsed = sendEmailSchema.safeParse(input);

    if (!parsed.success) {
      return {
        content: [{
          type: "text" as const,
          text: "Invalid email input: " + parsed.error.message,
        }],
        isError: true,
      };
    }

    const { customerId, subject, body } = parsed.data;

    // 2. Find the customer.
    const customer = customers.find(
      (item) =>
        item.id.toLowerCase() === customerId.toLowerCase()
    );

    if (!customer) {
      return {
        content: [{
          type: "text" as const,
          text: `Customer ${customerId} was not found.`,
        }],
        isError: true,
      };
    }

    // 3. Create a simulated email record.
    const email = {
      id: `EMAIL-${randomUUID()}`,
      customerId: customer.id,
      recipient: customer.email,
      subject,
      body,
      status: "SIMULATED" as const,
      createdAt: new Date().toISOString(),
    };

    emails.push(email);

    // 4. Return result.
    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify(email, null, 2),
      }],
      structuredContent: email,
    };
  },
};
