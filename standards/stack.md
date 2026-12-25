# Default stack

Use these unless the spec gives a reason not to. A different choice that is hard to reverse gets a decision record.

| Need | Full-stack app | AI product |
|---|---|---|
| Web interface | Next.js, TypeScript, Tailwind CSS | Same |
| API | Next.js server code | Python, FastAPI |
| Database and auth | Supabase (Postgres) | Same |
| Tests | Vitest, Playwright | pytest, evals, Playwright |
| Web hosting | Vercel | Vercel |
| Server hosting | Render, only if needed | Render |

- **Cost:** the default budget is $0 beyond the owner's AI subscription. Any spending needs the owner's approval first.
- **Free plans:** check the current limits and commercial-use terms while writing the spec. Record what happens when the app goes idle or reaches a limit.
- **Model calls made by a product** are separate from the owner's AI subscription. The spec must name a model option that fits the budget, and a spending cap.
- **Portability:** server-side code has a Dockerfile, so it can move hosts.
- **Not by default:** Kubernetes, Terraform, message queues and microservices.
