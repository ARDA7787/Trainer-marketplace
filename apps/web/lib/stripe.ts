import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-04-10",
  typescript: true,
});

export async function createCheckoutSession({
  amount,
  productName,
  productDescription,
  customerId,
  successUrl,
  cancelUrl,
  metadata,
  connectedAccountId,
}: {
  amount: number;
  productName: string;
  productDescription?: string;
  customerId?: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
  connectedAccountId?: string;
}) {
  const platformFeePercent = parseInt(process.env.STRIPE_PLATFORM_FEE_PERCENT || "15");
  const applicationFeeAmount = Math.round(amount * (platformFeePercent / 100));

  return stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: productName,
            description: productDescription,
          },
          unit_amount: amount,
        },
        quantity: 1,
      },
    ],
    customer: customerId,
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    payment_intent_data: {
      capture_method: "manual",
      metadata,
      ...(connectedAccountId && {
        application_fee_amount: applicationFeeAmount,
        transfer_data: {
          destination: connectedAccountId,
        },
      }),
    },
  });
}

export async function createConnectAccount(email: string) {
  return stripe.accounts.create({
    type: "express",
    email,
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
  });
}

export async function createAccountLink(
  accountId: string,
  refreshUrl: string,
  returnUrl: string
) {
  return stripe.accountLinks.create({
    account: accountId,
    refresh_url: refreshUrl,
    return_url: returnUrl,
    type: "account_onboarding",
  });
}

export async function capturePaymentIntent(paymentIntentId: string) {
  return stripe.paymentIntents.capture(paymentIntentId);
}

export async function createTransfer({
  amount,
  destinationAccountId,
  transferGroup,
}: {
  amount: number;
  destinationAccountId: string;
  transferGroup?: string;
}) {
  return stripe.transfers.create({
    amount,
    currency: "usd",
    destination: destinationAccountId,
    transfer_group: transferGroup,
  });
}
