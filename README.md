# Training Marketplace

A scalable marketplace for connecting clients with trainers/coaches. Built with Next.js, Supabase, Stripe, Cal.com, and Resend.

## Quick Start

```bash
# Clone and install
git clone <repo-url>
cd training-marketplace
pnpm install

# Setup environment
cp .env.example .env.local
# Edit .env.local with your credentials

# Generate Prisma client and start dev
pnpm db:generate
pnpm dev
```

## Tech Stack

- **Frontend/API**: Next.js 14 (App Router)
- **Database**: Supabase (PostgreSQL + Auth + Storage)
- **ORM**: Prisma
- **Payments**: Stripe Connect
- **Scheduling**: Cal.com
- **Emails**: Resend
- **Styling**: Tailwind CSS

## Project Structure

```
training-marketplace/
├── apps/web/           # Next.js app
├── packages/database/  # Prisma schema + client
├── supabase/           # Migrations + Edge Functions
├── infra/              # Docs + IaC
└── .github/workflows/  # CI/CD
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run tests |
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:push` | Push schema to database |
| `pnpm db:seed` | Seed sample data |

## Environment Variables

See `.env.example` for required variables. You'll need:
- Supabase project credentials
- Stripe API keys
- Cal.com API key
- Resend API key

## License

MIT
