# ProofOfWork project memory

Updated 21 December 2026 for the CSC336 Web Technologies project and viva.

## What the project does

Students apply for tasks from verified posters. Acceptance reserves a place and unlocks submission. Approval of delivered work adds a portfolio entry with the organization, task title, estimated hours, skills, rating, feedback and approval date. Students can share the portfolio link or an individual public entry. Estimated hours come from the task brief.

## Decisions to keep in mind

- The chosen Assignment 03 stack is React, Vite, Express, Mongoose and MongoDB. The separate terminal brief specifies FastAPI and PostgreSQL. Confirm the course accepts the selected stack before submission.
- Keep the code easy to explain. React screens call service functions. Express routes call middleware and named controllers. Mongoose models define the six collections.
- For viva practice, trace `handleApply` through `applyForTask` at `POST /tasks/:id/claim`. This creates a pending submission. Only the owning poster can call `PATCH /submissions/:id/application`. Acceptance sets `claimed` and reserves a place together. Declining leaves capacity unchanged. Pending applications can wait on filled tasks and end on closure, expiry or removal.
- The task board and Discover Talent share `SearchForm` and `useFilters`. Query rules live in `middleware/validators.js`. The controllers translate validated filters into MongoDB queries.
- The four account roles are student, poster, recruiter and admin. A poster represents an organization and needs admin verification before publishing a task.
- Use blue `#1E45FB` and lime `#CDF22B`. Keep the task title’s autocomplete disabled. The browser test checks typing through the third character and beyond.

## Run and demonstrate

Use Node.js 22.12 or newer. Run `npm ci` on a fresh checkout, then `npm run dev` from the repository root. On Windows, `npm.cmd` works when PowerShell blocks npm scripts. Restart the server after backend edits. An automatically generated signing key changes on restart, so sign back in if needed.

With no `MONGO_URI`, a local MongoDB replica set starts automatically. The first run downloads the database binary. Keep the existing `.local/data` directory and use one server at a time. An empty local database gets fictional examples. A configured external database needs transaction support. Preserve existing data and keep secrets out of Git.

1. Open [the example portfolio](http://localhost:5000/portfolio/student) as a guest and select a project title to view the entry.
2. Use the demo accounts in [README.md](README.md) to publish, apply, accept, submit and approve a test project. Keep roles in separate browser profiles to avoid repeated login attempts.
3. Hide the entry as the student and refresh the guest view. Compare the visible entries and totals.

## Where to look in the code

| Area | Files and behavior |
| --- | --- |
| Startup | `server.js` starts the application. `app.js` mounts eight routers at `/api/v1`. `db/db.js` manages the connection and transactions. |
| Accounts | `middleware/requireAuth.js` loads active users. `middleware/validators.js` checks request bodies. Admins grant or revoke poster verification through `controllers/adminController.js`. |
| Recruitment | [recruitment.jsx](public/js/recruitment.jsx) calls [recruitmentService.js](public/js/recruitmentService.js). [recruitmentController.js](controllers/recruitmentController.js) manages private student shortlists and internship or job invitations. A pending invitation is unique per recruiter and student. |
| Task lifecycle | `controllers/tasksController.js` handles availability, ownership, capacity and the three-active-claim limit. `controllers/submissionsController.js` checks capacity again on acceptance and handles delivery, up to two revisions, withdrawal, rejection and approval. |
| Approval | The task owner approves a submission with a rating. A transaction saves the approval and the snapshot from `models/PortfolioEntry.js` together. A unique submission reference prevents duplicate records. Students control visibility only. |
| Portfolio | `controllers/portfoliosController.js` retrieves entries and calculates totals across pages. `public/js/portfolio.jsx` displays the portfolio and individual entries with a copy-link button. |
| Discover Talent | `public/js/discover.jsx` uses `portfolioService.js` to request `GET /api/v1/portfolios/public/feed`. The public page is `/discover`. Each post comes from a public portfolio entry belonging to an active student. |

Students edit an optional public headline in **My profile**. It can contain up to 100 characters. The feed, profile and portfolio show the current headline. Use initials instead of photos. No migration or reseeding is needed. Search supports exact @usernames or partial matches on name, username, headline, title, skill and organization. Filters apply to project category, demonstrated skill and minimum rating. Public project details include the current task brief unless the task was removed.

## Privacy checks

- Approved entries start public. Owners can hide or restore them. Guests get 404 for hidden entries. Public totals exclude hidden work. Inactive students have no public portfolio.
- The submission link and student note stay private to the student, task owner and authorized admins. Ratings and poster feedback appear on public entries.

- Recruiters register with a self-reported organization. They can save students and contact them through Invitations. Students respond in the app. The recruiter can provide an optional reply email. The app does not share login emails.
- The demo recruiter is included on fresh seeds. Use the registration form on existing databases without resetting them.

## Checks and handoff

- `npm test` runs the API tests. `npm run test:browser` builds the site and runs Chrome on port 5187. Both use isolated test databases. Browser screenshots go into `docs/screens`.
- `npm run report` checks the screenshots and footer spacing, then generates [the PDF](docs/ProofOfWork.pdf) from [report.html](docs/report.html).
- See [the viva guide](docs/VIVA.md) for a short walkthrough, including the feed query and privacy rules.
- Team names and registration numbers remain blank in the report. Fill the team element when those details are available and regenerate the PDF. This is a local demo. No public deployment is configured.
