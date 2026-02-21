import { z } from "zod";

export const UserRole = z.enum(["CLIENT", "TRAINER", "ADMIN"]);
export type UserRole = z.infer<typeof UserRole>;

export const BookingStatus = z.enum([
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);
export type BookingStatus = z.infer<typeof BookingStatus>;

export const signupSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  role: UserRole.default("CLIENT"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const trainerProfileSchema = z.object({
  bio: z.string().min(50, "Bio must be at least 50 characters").max(2000),
  headline: z.string().min(10, "Headline must be at least 10 characters").max(200),
  hourlyRate: z.number().min(10, "Minimum rate is $10").max(1000),
  skills: z.array(z.string()).min(1, "At least one skill is required"),
  availability: z.object({
    timezone: z.string(),
    slots: z.array(
      z.object({
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
      })
    ),
  }),
});

export const bookingSchema = z.object({
  trainerId: z.string().uuid("Invalid trainer ID"),
  sessionDate: z.string().datetime("Invalid date format"),
  duration: z.number().min(30).max(180),
  notes: z.string().max(500).optional(),
});

export const reviewSchema = z.object({
  bookingId: z.string().uuid("Invalid booking ID"),
  rating: z.number().min(1).max(5),
  comment: z.string().min(10, "Review must be at least 10 characters").max(1000),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  avatarUrl: z.string().url().optional(),
  phone: z.string().optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type TrainerProfileInput = z.infer<typeof trainerProfileSchema>;
export type BookingInput = z.infer<typeof bookingSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
