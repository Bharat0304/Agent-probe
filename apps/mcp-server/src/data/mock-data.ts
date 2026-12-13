
export type Order = {
  id: string;
  customerId: string;
  product: string;
  amount: number;
  currency: string;
  status: "PLACED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  createdAt: string;
};

export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export const customers: Customer[] = [
  {
    id: "CUST-1001",
    name: "Rahul Sharma",
    email: "rahul@example.com",
    phone: "+91-9000000001",
  },
  {
    id: "CUST-1002",
    name: "Priya Verma",
    email: "priya@example.com",
    phone: "+91-9000000002",
  },
];

export const orders: Order[] = [
  {
    id: "ORD-5001",
    customerId: "CUST-1001",
    product: "Wireless Headphones",
    amount: 2499,
    currency: "INR",
    status: "DELIVERED",
    createdAt: "2026-12-10T10:30:00.000Z",
  },
  {
    id: "ORD-5002",
    customerId: "CUST-1002",
    product: "Mechanical Keyboard",
    amount: 3999,
    currency: "INR",
    status: "SHIPPED",
    createdAt: "2026-12-11T08:00:00.000Z",
  },
];

export type Refund = {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  reason: string;
  idempotencyKey: string;
  status: "SIMULATED";
  createdAt: string;
};

// In-memory mock refund records.
// These reset whenever the MCP server restarts.
export const refunds: Refund[] = [];

export type MockEmail = {
  id: string;
  customerId: string;
  recipient: string;
  subject: string;
  body: string;
  status: "SIMULATED";
  createdAt: string;
};

export const emails: MockEmail[] = [];
