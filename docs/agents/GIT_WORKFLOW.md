# Gather — Git & Pull Request Workflow

This guide defines the standard Git + PR workflow for building **Gather** with T3 Code's multi-agent setup (especially once running in `full-access` mode).

## Recommended Pattern: Trunk-Based Development + PR per Vertical Slice
Using **1 PR per completed task/slice** is an industry-standard best practice—especially when you switch T3 Code to `full-access` mode, because **GitHub PRs become your safety gate** instead of clicking "approve" on every single shell command.

### Best Practice Adjustment
- **Do:** Open **1 PR per vertical slice or logical agent task** (e.g., `feat/phase1-prisma-schema-auth`, `feat/phase1-org-rbac`, `feat/phase2-event-crud`, `test/phase1-tenant-isolation`).
- **Avoid:** Opening a PR for tiny 1-file micro-edits (creates merge conflict churn across parallel worktrees) or 1 giant PR for an entire phase (too hard to review).
- **Ideal PR size:** ~150–500 lines, independently testable, passes CI (`lint`, `typecheck`, `test`, `build`).

## Branch Naming Convention
- `feat/phase<N>-<short-slug>` — New feature slice (e.g., `feat/phase1-better-auth`)
- `fix/<short-slug>` — Bug fix
- `test/phase<N>-<short-slug>` — Test coverage / concurrency / E2E tests
- `chore/<short-slug>` — Tooling, CI, docs, refactoring

## Commit Message Convention (Conventional Commits)
Agents MUST commit each logical chunk as soon as it is complete and verified using **Conventional Commits**:
- `feat(<scope>): <summary>` — New feature or capability (e.g., `feat(events): add draft event create and publish endpoints`)
- `fix(<scope>): <summary>` — Bug fix (e.g., `fix(check-in): handle unique constraint conflict idempotently`)
- `test(<scope>): <summary>` — Adding or updating tests
- `refactor(<scope>): <summary>` — Code restructure with no behavior change
- `docs(<scope>): <summary>` — Documentation or ADR updates
- `ci(<scope>): <summary>` — GitHub Actions / build pipeline changes
- `chore(<scope>): <summary>` — Tooling, dependencies, config, scaffolding

Keep commits focused, atomic, and green (never commit broken builds or secrets).

## Multi-Agent PR Flow in T3 Code
1. **`main` stays protected and always green.** Never push unreviewed feature work directly to `main`.
2. **Orchestrator delegates a task** to a Gemini Hydrogen subagent with `isolation: "worktree"` (creating a fresh branch off `main`).
3. **Subagent implements & verifies** (`format:check`, `lint`, `typecheck`, `test`, `build`), commits cleanly on its branch.
4. **Independent Review (Hydrogen Reviewer agent):** Audits the diff for security, tenant isolation, and architecture boundaries before the PR is handed to you.
5. **PR Opened on GitHub:** Using the template in `.github/PULL_REQUEST_TEMPLATE.md`, CI runs automatically via `.github/workflows/ci.yml`.
6. **You Review & Squash-Merge:** You review the PR diff + CI status on GitHub, approve, and **Squash and Merge** into `main` so `main` has a clean linear history.
7. **Dependent tasks:** When Task B depends on Task A's unmerged code, either merge Task A first (preferred) or stack Task B's branch on top of Task A.

## Recommended GitHub Repository Settings (Once Connected)
On GitHub (`Settings → Branches → Branch protection rules` for `main`):
- Require a pull request before merging (1 approval).
- Require status checks to pass before merging (`verify` from `.github/workflows/ci.yml`).
- Enable **Squash merging** (and auto-delete head branches after merge).
