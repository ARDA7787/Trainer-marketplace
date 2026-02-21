import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { email: "admin@training-marketplace.com" },
    update: {},
    create: {
      email: "admin@training-marketplace.com",
      name: "Admin User",
      role: UserRole.ADMIN,
      emailVerified: true,
    },
  });
  console.log("Created admin:", admin.email);

  // Create sample trainer
  const trainer = await prisma.user.upsert({
    where: { email: "trainer@example.com" },
    update: {},
    create: {
      email: "trainer@example.com",
      name: "John Trainer",
      role: UserRole.TRAINER,
      emailVerified: true,
      trainerProfile: {
        create: {
          bio: "Experienced fitness trainer with 10+ years of experience helping clients achieve their goals.",
          headline: "Certified Personal Trainer & Nutrition Coach",
          hourlyRate: 75.0,
          skills: ["Fitness", "Weight Training", "Nutrition", "HIIT"],
          availability: {
            timezone: "America/New_York",
            slots: [
              { dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
              { dayOfWeek: 2, startTime: "09:00", endTime: "17:00" },
              { dayOfWeek: 3, startTime: "09:00", endTime: "17:00" },
              { dayOfWeek: 4, startTime: "09:00", endTime: "17:00" },
              { dayOfWeek: 5, startTime: "09:00", endTime: "15:00" },
            ],
          },
          isActive: true,
        },
      },
    },
  });
  console.log("Created trainer:", trainer.email);

  // Create sample client
  const client = await prisma.user.upsert({
    where: { email: "client@example.com" },
    update: {},
    create: {
      email: "client@example.com",
      name: "Jane Client",
      role: UserRole.CLIENT,
      emailVerified: true,
    },
  });
  console.log("Created client:", client.email);

  console.log("Seeding completed!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
