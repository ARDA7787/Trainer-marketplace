import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { trainerProfileSchema } from "@/lib/validation";
import { ZodError } from "zod";

export async function GET(request: NextRequest) {
  const supabase = createClient();
  const { searchParams } = new URL(request.url);

  const skill = searchParams.get("skill");
  const minRate = searchParams.get("minRate");
  const maxRate = searchParams.get("maxRate");
  const minRating = searchParams.get("minRating");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  try {
    // First, fetch all trainers matching filters (without pagination) to calculate ratings
    let query = supabase
      .from("trainer_profiles")
      .select(`
        *,
        user:users(id, name, avatar_url),
        reviews:reviews(rating)
      `, { count: "exact" })
      .eq("is_active", true);

    if (skill) {
      query = query.contains("skills", [skill]);
    }

    if (minRate) {
      query = query.gte("hourly_rate", parseInt(minRate));
    }

    if (maxRate) {
      query = query.lte("hourly_rate", parseInt(maxRate));
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw error;

    // Calculate average ratings for all trainers
    const trainersWithRatings = data?.map((trainer) => {
      const reviews = trainer.reviews || [];
      const avgRating =
        reviews.length > 0
          ? reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0) / reviews.length
          : null;
      return {
        ...trainer,
        avgRating,
        reviewCount: reviews.length,
        reviews: undefined,
      };
    }) || [];

    // Filter by minimum rating BEFORE pagination
    const filteredTrainers = minRating
      ? trainersWithRatings.filter(
          (t) => t.avgRating && t.avgRating >= parseFloat(minRating)
        )
      : trainersWithRatings;

    // Apply pagination after filtering
    const total = filteredTrainers.length;
    const startIndex = (page - 1) * limit;
    const paginatedTrainers = filteredTrainers.slice(startIndex, startIndex + limit);

    return NextResponse.json({
      trainers: paginatedTrainers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Error fetching trainers:", err);
    return NextResponse.json(
      { error: "Failed to fetch trainers" },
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
    const validatedData = trainerProfileSchema.parse(body);

    // Check if user already has a trainer profile
    const { data: existing } = await supabase
      .from("trainer_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: "Trainer profile already exists" },
        { status: 409 }
      );
    }

    // Create trainer profile
    const { data: profile, error: profileError } = await supabase
      .from("trainer_profiles")
      .insert({
        user_id: user.id,
        bio: validatedData.bio,
        headline: validatedData.headline,
        hourly_rate: validatedData.hourlyRate,
        skills: validatedData.skills,
        availability: validatedData.availability,
        is_active: false, // Requires Stripe onboarding
      })
      .select()
      .single();

    if (profileError) throw profileError;

    // Update user role to TRAINER
    await supabase
      .from("users")
      .update({ role: "TRAINER" })
      .eq("id", user.id);

    return NextResponse.json({ profile }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: err.errors },
        { status: 400 }
      );
    }
    console.error("Error creating trainer profile:", err);
    return NextResponse.json(
      { error: "Failed to create trainer profile" },
      { status: 500 }
    );
  }
}
