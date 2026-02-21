import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { headers } from "next/headers";
import Stripe from "stripe";
import { prisma } from "database";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

if (!webhookSecret) {
  console.warn("STRIPE_WEBHOOK_SECRET is not set - webhook verification will fail");
}

export async function POST(request: NextRequest) {
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const body = await request.text();
  const signature = headers().get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(
          event.data.object as Stripe.PaymentIntent
        );
        break;

      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(
          event.data.object as Stripe.PaymentIntent
        );
        break;

      case "charge.refunded":
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;

      case "account.updated":
        await handleAccountUpdated(event.data.object as Stripe.Account);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Error processing webhook:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}

async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.bookingId;
  const trainerId = paymentIntent.metadata?.trainerId;
  const clientId = paymentIntent.metadata?.clientId;

  if (!bookingId || !trainerId || !clientId) {
    console.error("Missing metadata in payment intent:", paymentIntent.id);
    return;
  }

  const platformFeePercent = parseInt(process.env.STRIPE_PLATFORM_FEE_PERCENT || "15");
  const amount = paymentIntent.amount;
  const platformFee = Math.round(amount * (platformFeePercent / 100));
  const trainerPayout = amount - platformFee;

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CONFIRMED" },
    }),
    prisma.payment.create({
      data: {
        bookingId,
        userId: clientId,
        amount: amount / 100,
        platformFee: platformFee / 100,
        trainerPayout: trainerPayout / 100,
        currency: paymentIntent.currency,
        status: "AUTHORIZED",
        stripePaymentId: paymentIntent.id,
      },
    }),
  ]);

  console.log(`Payment authorized for booking ${bookingId}`);
}

async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.bookingId;
  if (!bookingId) return;

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    }),
    prisma.payment.updateMany({
      where: { bookingId, status: "PENDING" },
      data: { status: "FAILED" },
    }),
  ]);

  console.log(`Payment failed for booking ${bookingId}`);
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  const bookingId = charge.metadata?.bookingId;
  if (!bookingId) return;

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    }),
    prisma.payment.update({
      where: { bookingId },
      data: { 
        status: "REFUNDED",
        refundedAt: new Date(),
      },
    }),
  ]);

  console.log(`Refund processed for booking ${bookingId}`);
}

async function handleAccountUpdated(account: Stripe.Account) {
  if (!account.id) return;

  const chargesEnabled = account.charges_enabled;
  const payoutsEnabled = account.payouts_enabled;
  const isOnboarded = chargesEnabled && payoutsEnabled;

  await prisma.trainerProfile.updateMany({
    where: { stripeAccountId: account.id },
    data: { 
      stripeOnboarded: isOnboarded,
      isActive: isOnboarded,
    },
  });

  console.log(`Account ${account.id} updated - onboarded: ${isOnboarded}`);
}
