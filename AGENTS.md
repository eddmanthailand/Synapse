# Project instructions

## Codex model recommendations

- Use GPT-6 Luna as the user's default Codex model, as reported by the user.
- For each task, assess whether the current model is suitable for its complexity and risk, preferring the lowest-cost model that is sufficient.
- If another model would materially improve the result, explain why and recommend a model tier before starting the dependent work. The user changes the model; do not claim to switch it yourself.
- Do not claim access to the active model selector or current model pricing unless those details are explicitly available.

## Solo development workflow

- Work in this repository's single checkout on the `main` branch. Do not create feature branches or additional Git worktrees.
- Work on one vertical slice at a time and commit coherent progress on `main`.
- Finish work sessions with no uncommitted changes. If interrupted mid-task, commit a checkpoint and record the next steps.
- Track Supabase schema changes as repository migrations.
- A commit is a development checkpoint; it does not mean the app is open to general owners. Keep general signup closed until the first-owner end-to-end flow is ready.

## First-owner production testing

- During development, the user is the first owner, using their separately controlled Google account and dedicated tenant against the Supabase production project.
- The user accepts that data in their own tenant may be modified or deleted during development. Maintain tenant isolation, RLS, and server-side secret handling.
- Test real LINE OA inbound webhooks and outbound replies/push messages using the user's own LINE OA. These may reach real recipients and consume real quota or incur charges. Test Thunder and other integrations against the user's accounts as specified in the project plan.
