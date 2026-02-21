#!/bin/bash
set -e

echo "🚀 Setting up Training Marketplace..."

# Check Node.js version
REQUIRED_NODE_VERSION=20
CURRENT_NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)

if [ "$CURRENT_NODE_VERSION" -lt "$REQUIRED_NODE_VERSION" ]; then
  echo "❌ Node.js $REQUIRED_NODE_VERSION+ is required. Current: $(node -v)"
  exit 1
fi

# Check pnpm
if ! command -v pnpm &> /dev/null; then
  echo "📦 Installing pnpm..."
  corepack enable
  corepack prepare pnpm@9.1.0 --activate
fi

# Install dependencies
echo "📦 Installing dependencies..."
pnpm install

# Setup environment
if [ ! -f .env.local ]; then
  echo "📝 Creating .env.local from .env.example..."
  cp .env.example .env.local
  echo "⚠️  Please update .env.local with your actual credentials"
fi

# Generate Prisma client
echo "🗄️  Generating Prisma client..."
pnpm db:generate

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "  1. Update .env.local with your Supabase and Stripe credentials"
echo "  2. Run 'pnpm db:push' to sync database schema"
echo "  3. Run 'pnpm db:seed' to seed sample data"
echo "  4. Run 'pnpm dev' to start development server"
