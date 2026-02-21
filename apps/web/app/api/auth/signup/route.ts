import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signupSchema } from "@/lib/validation";
import { ZodError } from "zod";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = signupSchema.parse(body);

    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email: validatedData.email,
      password: validatedData.password,
      options: {
        data: {
          name: validatedData.name,
          role: validatedData.role,
        },
      },
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    if (!data.user) {
      return NextResponse.json(
        { error: "Failed to create user account" },
        { status: 500 }
      );
    }

    // Create user record in database
    const { error: dbError } = await supabase.from("users").insert({
      id: data.user.id,
      email: validatedData.email,
      name: validatedData.name,
      role: validatedData.role,
    });

    if (dbError) {
      // Rollback: delete the auth user if DB insert fails
      console.error("Failed to create user record:", dbError);
      await supabase.auth.admin.deleteUser(data.user.id).catch((err) => {
        console.error("Failed to rollback auth user:", err);
      });
      return NextResponse.json(
        { error: "Failed to create user profile. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Signup successful. Please check your email for verification.",
      user: data.user,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: err.errors },
        { status: 400 }
      );
    }
    console.error("Signup error:", err);
    return NextResponse.json(
      { error: "Signup failed" },
      { status: 500 }
    );
  }
}
