# Project Agent Guidelines

## Git Branching & Workflow
- **`dev` (working branch):** All day-to-day development, experiments, design documentation (`design.md`), and agent/local tooling (`AGENTS.md`, `.agents/`) live here. Always work on `dev`.
- **`main` (sterile submission branch):** Contains **only** finalized, submission-ready project deliverables. Never commit regular work directly to `main`.
- **Promoting to `main`:** Move changes from `dev` to `main` only for deliberate, finished milestones we explicitly want to save/submit. Always ensure dev-only files (`AGENTS.md`, `.agents/`, `design.md`) are excluded from `main`.

## Permission for Uncertainty & Escalation
- **You have explicit permission to be uncertain.** Never guess, invent missing requirements, or silently assume unverified behavior.
- If a requirement is ambiguous, key context is missing, an external API/tool behaves unexpectedly, or you are not confident in a design decision — **stop and escalate to the user** with clear, specific questions and concrete options before proceeding.
