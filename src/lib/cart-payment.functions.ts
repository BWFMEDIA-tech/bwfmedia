import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const confirmCartPayment = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({
    sessionId: z.string().max(255).regex(/^cs_(test|live)_[A-Za-z0-9]+$/),
    environment: z.enum(["sandbox", "live"]),
  }).parse(input))
  .handler(async ({ data }) => {
    try {
      const { createStripeClient } = await import("./stripe.server");
      const { readCartPayment } = await import("./cart-payment.server");
      return await readCartPayment(createStripeClient(data.environment), data.sessionId, data.environment);
    } catch { return { kind: "error" as const }; }
  });