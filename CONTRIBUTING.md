# Contributing

## Branching Strategy

- `main` - Production-ready code
- `develop` - Integration branch
- `feature/*` - New features
- `fix/*` - Bug fixes

## PR Process

1. Create feature branch from `develop`
2. Make changes with clear commits
3. Run `pnpm lint && pnpm test`
4. Open PR to `develop`
5. Get review approval
6. Squash merge

## Coding Standards

- TypeScript strict mode
- Zod for runtime validation
- Prettier formatting (auto on save)
- ESLint rules enforced

## Commit Messages

```
type(scope): description

feat(booking): add cancellation flow
fix(stripe): handle webhook retry
docs(readme): update setup steps
```
