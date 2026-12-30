# WashFlow

Stage: prod

Start with [README.md](README.md) and [OVERVIEW.md](OVERVIEW.md). Architecture, business rules and
module notes live in [docs/context/](docs/context/).

## Deploy

Full procedure and safety gates: [docs/operations/deployment.md](docs/operations/deployment.md).

- **Deploy command:** merge a green pull request into `main`. The push to `main` runs
  `.github/workflows/ci.yml`: lint, unit and E2E tests, full-SHA images, then the guarded deployment.
  There is no separate manual command.
- **Merge gate:** backend and frontend lint, unit tests and E2E must all pass on the pull request.
  Never merge with a red, missing or skipped one. `Build & Push Docker Image` and
  `Deploy to Hetzner` are skipped on pull requests by design.
- **Before merging:** record the commit of the last successful `Deploy to Hetzner` job. It is the
  rollback target.
- **Smoke check:** the `Deploy to Hetzner` job is green, `https://washflow.solutions/` returns 200,
  and `https://washflow.solutions/api/v1/health` returns 200 with `data.status` equal to `ok`.
- **Rollback:** if the deployment fails, the helper attempts an app-only rollback by itself. Verify
  health afterwards, a failed job does not prove recovery. To roll back later, revert the merge
  commit through a pull request and let CI deploy it. For an urgent rollback, an operator uses the
  recorded `rollback.json` as described in
  [Rollback and retained evidence](docs/operations/deployment.md#rollback-and-retained-evidence).
- **Database:** never rolled back automatically. The deployment refuses pending migrations and
  schema drift, so a change with a migration needs its own reviewed procedure first.
- **Booking widget:** CI neither checks nor deploys `frontend-booking/`. Build and test it locally.
