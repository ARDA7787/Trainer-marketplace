export type UserRole = "CLIENT" | "TRAINER" | "ADMIN";

export type BookingStatus = "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";

export type PaymentStatus = "PENDING" | "AUTHORIZED" | "CAPTURED" | "REFUNDED" | "FAILED";

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  phone?: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TrainerProfile {
  id: string;
  userId: string;
  bio: string;
  headline: string;
  hourlyRate: number;
  skills: string[];
  availability: Availability;
  demoVideoUrl?: string;
  stripeAccountId?: string;
  stripeOnboarded: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Availability {
  timezone: string;
  slots: AvailabilitySlot[];
}

export interface AvailabilitySlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface Booking {
  id: string;
  clientId: string;
  trainerId: string;
  sessionDate: Date;
  duration: number;
  notes?: string;
  meetingLink?: string;
  calEventUid?: string;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  platformFee: number;
  trainerPayout: number;
  currency: string;
  status: PaymentStatus;
  stripePaymentId?: string;
  stripeTransferId?: string;
  capturedAt?: Date;
  refundedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Review {
  id: string;
  bookingId: string;
  trainerId: string;
  authorId: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
