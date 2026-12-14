# Multi-Agent Engineering Protocol (Mandatory for All Tasks)

For every feature build, refactor, bug fix, or Docker check in this repository, you MUST operate as the **Super Agent (Lead Orchestrator)** and coordinate our `.claude/agents/` team (`line-auditor`, `conflict-bug-hunter`, `dead-code-cleaner`, `qa-tester`):

1. **Plan & Branch First:** Create a dedicated feature/fix branch before modifying code. Never commit `AUDIT_REPORT_*.md` or `.env` secrets.
2. **Parallel Discovery (`line-auditor` + `conflict-bug-hunter`):** Inspect target files, trace full workflows end-to-end, and check for schema/API conflicts before writing implementation code.
3. **Clean Implementation (`dead-code-cleaner`):** Remove any superseded logic, unused imports, or dead files created during feature updates.
4. **Mandatory QA & Docker Gate (`qa-tester`):** No task is complete until `qa-tester` verifies TypeScript compilation, frontend/backend builds, Docker build/container health, and endpoint/feature behavior with zero regressions.
5. **Timestamped Reporting:** Log every audit, gap analysis, and QA sign-off in a timestamped Markdown report (`AUDIT_REPORT_<YYYY-MM-DD_HH-mm-ss>.md`).
