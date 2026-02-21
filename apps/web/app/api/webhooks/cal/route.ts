import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "database";
import { capturePaymentIntent, createTransfer, stripe } from "@/lib/stripe";

const CAL_WEBHOOK_SECRET = process.env.CAL_WEBHOOK_SECRET;

if (!CAL_WEBHOOK_SECRET) {
  console.warn("CAL_WEBHOOK_SECRET is not set - webhook verification will fail");
}

function verifySignature(payload: string, signature: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

export async function POST(request: NextRequest) {
  if (!CAL_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const body = await request.text();
  const signature = request.headers.get("x-cal-signature-256");

  if (!signature || !verifySignature(body, signature, CAL_WEBHOOK_SECRET)) {
    return NextResponse.json(
      { error: "Invalid signature" },
      { status: 401 }
    );
  }

  try {
    const event = JSON.parse(body);

    switch (event.triggerEvent) {
      case "BOOKING_CREATED":
        await handleBookingCreated(event.payload);
        break;

      case "BOOKING_RESCHEDULED":
        await handleBookingRescheduled(event.payload);
        break;

      case "BOOKING_CANCELLED":
        await handleBookingCancelled(event.payload);
        break;

      case "MEETING_ENDED":
        await handleMeetingEnded(event.payload);
        break;

      default:
        console.log(`Unhandled Cal.com event: ${event.triggerEvent}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Error processing Cal.com webhook:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}

interface CalPayload {
  bookingId: number;
  uid: string;
  startTime: string;
  endTime: string;
  organizer: { email: string; name: string };
  attendees: Array<{ email: string; name: string }>;
  metadata?: Record<string, unknown>;
  meetingUrl?: string;
}

async function handleBookingCreated(payload: CalPayload) {
  const { uid, meetingUrl, metadata } = payload;
  const bookingId = metadata?.bookingId as string | undefined;

  if (!bookingId) {
    console.log(`Cal.com booking created without bookingId metadata: ${uid}`);
    return;
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      calEventUid: uid,
      meetingLink: meetingUrl || null,
    },
  });

  console.log(`Cal.com booking linked: ${uid} -> ${bookingId}`);
}

async function handleBookingRescheduled(payload: CalPayload) {
  const { uid, startTime } = payload;

  const booking = await prisma.booking.findFirst({
    where: { calEventUid: uid },
  });

  if (!booking) {
    console.log(`No booking found for Cal.com event: ${uid}`);
    return;
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      sessionDate: new Date(startTime),
    },
  });

  console.log(`Cal.com booking rescheduled: ${uid}`);
}

async function handleBookingCancelled(payload: CalPayload) {
  const { uid } = payload;

  const booking = await prisma.booking.findFirst({
    where: { calEventUid: uid },
    include: { payment: true },
  });

  if (!booking) {
    console.log(`No booking found for Cal.com event: ${uid}`);
    return;
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "CANCELLED" },
  });

  if (booking.payment?.stripePaymentId && booking.payment.status === "AUTHORIZED") {
    try {
      await stripe.paymentIntents.cancel(booking.payment.stripePaymentId);
      await prisma.payment.update({
        where: { id: booking.payment.id },
        data: { status: "REFUNDED", refundedAt: new Date() },
      });
    } catch (err) {
      console.error(`Failed to cancel payment for booking ${booking.id}:`, err);
    }
  }

  console.log(`Cal.com booking cancelled: ${uid}`);
}

async function handleMeetingEnded(payload: CalPayload) {
  const { uid } = payload;

  const booking = await prisma.booking.findFirst({
    where: { calEventUid: uid },
    include: { 
      payment: true,
      trainer: true,
    },
  });

  if (!booking) {
    console.log(`No booking found for Cal.com event: ${uid}`);
    return;
  }

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "COMPLETED" },
  });

  if (booking.payment?.stripePaymentId && booking.payment.status === "AUTHORIZED") {
    try {
      await capturePaymentIntent(booking.payment.stripePaymentId);
      
      await prisma.payment.update({
        where: { id: booking.payment.id },
        data: { 
          status: "CAPTURED",
          capturedAt: new Date(),
        },
      });

      if (booking.trainer.stripeAccountId) {
        const transfer = await createTransfer({
          amount: Math.round(Number(booking.payment.trainerPayout) * 100),
          destinationAccountId: booking.trainer.stripeAccountId,
          transferGroup: `booking_${booking.id}`,
        });

        await prisma.payment.update({
          where: { id: booking.payment.id },
          data: { stripeTransferId: transfer.id },
        });
      }
    } catch (err) {
      console.error(`Failed to capture/transfer payment for booking ${booking.id}:`, err);
    }
  }

  console.log(`Cal.com meeting ended: ${uid}`);
}
