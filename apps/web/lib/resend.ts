import { Resend } from "resend";

if (!process.env.RESEND_API_KEY) {
  throw new Error("RESEND_API_KEY is not set");
}

export const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendBookingConfirmation({
  to,
  trainerName,
  sessionDate,
  sessionTime,
  meetingLink,
}: {
  to: string;
  trainerName: string;
  sessionDate: string;
  sessionTime: string;
  meetingLink: string;
}) {
  return resend.emails.send({
    from: "Training Marketplace <bookings@yourdomain.com>",
    to,
    subject: `Booking Confirmed with ${trainerName}`,
    html: `
      <h1>Your session is confirmed!</h1>
      <p>You have a session scheduled with <strong>${trainerName}</strong></p>
      <p><strong>Date:</strong> ${sessionDate}</p>
      <p><strong>Time:</strong> ${sessionTime}</p>
      <p><a href="${meetingLink}">Join Meeting</a></p>
    `,
  });
}

export async function sendBookingReminder({
  to,
  trainerName,
  sessionTime,
  meetingLink,
}: {
  to: string;
  trainerName: string;
  sessionTime: string;
  meetingLink: string;
}) {
  return resend.emails.send({
    from: "Training Marketplace <reminders@yourdomain.com>",
    to,
    subject: `Reminder: Session with ${trainerName} in 30 minutes`,
    html: `
      <h1>Your session starts soon!</h1>
      <p>Your session with <strong>${trainerName}</strong> starts at ${sessionTime}</p>
      <p><a href="${meetingLink}">Join Meeting</a></p>
    `,
  });
}

export async function sendCancellationNotice({
  to,
  trainerName,
  sessionDate,
  refundAmount,
}: {
  to: string;
  trainerName: string;
  sessionDate: string;
  refundAmount?: string;
}) {
  return resend.emails.send({
    from: "Training Marketplace <bookings@yourdomain.com>",
    to,
    subject: `Session Cancelled with ${trainerName}`,
    html: `
      <h1>Session Cancelled</h1>
      <p>Your session with <strong>${trainerName}</strong> on ${sessionDate} has been cancelled.</p>
      ${refundAmount ? `<p>A refund of ${refundAmount} will be processed within 5-10 business days.</p>` : ""}
    `,
  });
}
