import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { bookingSchema } from "@/lib/validation";
import { createCheckoutSession } from "@/lib/stripe";
import { ZodError } from "zod";

export async function GET(request: NextRequest) {
  const supabase = createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const role = searchParams.get("role") || "client";

  try {
    // TODO: Replace with Prisma query
    let query = supabase
      .from("bookings")
      .select(`
        *,
        trainer:trainer_profiles(*),
        client:users(*)
      `);

    if (role === "trainer") {
      query = query.eq("trainer_id", user.id);
    } else {
      query = query.eq("client_id", user.id);
    }

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query.order("session_date", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ bookings: data });
  } catch (err) {
    console.error("Error fetching bookings:", err);
    return NextResponse.json(
      { error: "Failed to fetch bookings" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validatedData = bookingSchema.parse(body);

    // Get trainer profile with user info
    const { data: trainer, error: trainerError } = await supabase
      .from("trainer_profiles")
      .select("id, hourly_rate, stripe_account_id, stripe_onboarded, is_active, availability, user:users(name)")
      .eq("id", validatedData.trainerId)
      .single();

    if (trainerError || !trainer) {
      return NextResponse.json(
        { error: "Trainer not found" },
        { status: 404 }
      );
    }

    // Verify trainer is active and has completed Stripe onboarding
    if (!trainer.is_active) {
      return NextResponse.json(
        { error: "Trainer is not currently accepting bookings" },
        { status: 400 }
      );
    }

    if (!trainer.stripe_onboarded || !trainer.stripe_account_id) {
      return NextResponse.json(
        { error: "Trainer has not completed payment setup" },
        { status: 400 }
      );
    }

    // Check trainer availability for requested time
    const sessionDate = new Date(validatedData.sessionDate);
    const dayOfWeek = sessionDate.getUTCDay();
    const sessionTime = sessionDate.toISOString().slice(11, 16);
    const availability = trainer.availability as { timezone: string; slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }> };
    
    const availableSlot = availability?.slots?.find(
      (slot) => slot.dayOfWeek === dayOfWeek && 
                sessionTime >= slot.startTime && 
                sessionTime < slot.endTime
    );

    if (!availableSlot) {
      return NextResponse.json(
        { error: "Trainer is not available at the requested time" },
        { status: 400 }
      );
    }

    // Check for conflicting bookings
    const sessionEndTime = new Date(sessionDate.getTime() + validatedData.duration * 60000);
    const { data: conflictingBookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("trainer_id", validatedData.trainerId)
      .in("status", ["PENDING", "CONFIRMED"])
      .gte("session_date", sessionDate.toISOString())
      .lt("session_date", sessionEndTime.toISOString());

    if (conflictingBookings && conflictingBookings.length > 0) {
      return NextResponse.json(
        { error: "This time slot is already booked" },
        { status: 409 }
      );
    }

    // Create booking record
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        client_id: user.id,
        trainer_id: trainer.id,
        session_date: validatedData.sessionDate,
        duration: validatedData.duration,
        notes: validatedData.notes,
        status: "PENDING",
      })
      .select()
      .single();

    if (bookingError) throw bookingError;

    // Calculate price (convert Decimal to number)
    const hourlyRate = typeof trainer.hourly_rate === 'object' 
      ? parseFloat(trainer.hourly_rate.toString()) 
      : Number(trainer.hourly_rate);
    const priceInCents = Math.round((hourlyRate * validatedData.duration) / 60 * 100);
    const trainerUser = trainer.user as unknown as { name: string } | { name: string }[] | null;
    const trainerName = Array.isArray(trainerUser) ? trainerUser[0]?.name : trainerUser?.name || 'Trainer';

    // Create Stripe checkout session with dynamic pricing
    const checkoutSession = await createCheckoutSession({
      amount: priceInCents,
      productName: `Training Session with ${trainerName}`,
      productDescription: `${validatedData.duration} minute session`,
      successUrl: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking.id}/success`,
      cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking.id}/cancel`,
      connectedAccountId: trainer.stripe_account_id,
      metadata: {
        bookingId: booking.id,
        trainerId: trainer.id,
        clientId: user.id,
      },
    });

    return NextResponse.json({
      booking,
      checkoutUrl: checkoutSession.url,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: err.errors },
        { status: 400 }
      );
    }
    console.error("Error creating booking:", err);
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 }
    );
  }
}
