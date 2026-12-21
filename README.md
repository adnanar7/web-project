# ProofOfWork

A student micro-internship marketplace for CSC336 Web Technologies, BAI 5A. Students complete small projects for verified organizations and share a portfolio of approved work.

[Complete project explanation](docs/PROJECT_EXPLANATION.md) · [Viva walkthrough](docs/VIVA.md) · [Project report (PDF)](docs/ProofOfWork.pdf) · [Editable report source](docs/report.html) · [GitHub repository](https://github.com/adnanar7/web-project)

![Public task board](docs/screens/board.png)

## Stack and scope

This implementation follows Assignment 03 and the lab manual with React, React Router, Vite, Tailwind CSS, Node.js, Express, Mongoose and MongoDB. The lab terminal PDF specifies FastAPI and PostgreSQL. Confirm acceptance of the selected Express and MongoDB backend before submitting.

## Run locally

Use Node.js 22.12+ and npm. The project was tested on Windows with Node.js 24.18.0. From the repository root run

```sh
npm ci
npm run dev
```

Open [localhost on port 5000](http://localhost:5000). The same server handles React and the API. For a compiled build, stop the development server and run

```sh
npm run build
npm start
```

On Windows, use `npm.cmd` if PowerShell blocks npm.ps1. The first run without a configured database downloads MongoDB 7.0.24 from the MongoDB distribution service (about 600 MB on Windows). It starts a single-node replica set on loopback, normally on port 27173. The binary is cached under `.local/bin`, and WiredTiger persists the database under `.local/data`. Both paths are ignored by Git. Use Ctrl+C to shut down and keep just one app instance running against that directory.

An empty local database receives one admin, three verified posters, one recruiter, eight students, 21 tasks, sample claims and reviews, four portfolio entries and a report. Seed deadlines are relative to the first launch. Run `npm run seed` to populate an empty database manually. The script refuses to replace existing data unless called with `npm run seed -- --reset`. That flag deletes all records in the six application collections in the configured database. Only use it on a disposable demo database with the server stopped.

## Demonstration

All seeded accounts use the local demo password **Proof123!**. The application accepts email addresses at login. The people, organizations and delivery links are fictional test data.

| Account | What to try |
| --- | --- |
| student5@proof.test | Fresh student who can apply for tasks |
| student@proof.test | Three active claims, one revision request, three approved entries |
| poster@proof.test | Orbit Studio, with work to review |
| stackline@proof.test | Stackline poster |
| datawave@proof.test | Datawave poster |
| recruiter@proof.test | Indus Labs recruiter on a freshly seeded database |
| admin@proof.test | Verification, account management, reports and statistics |

1. Open separate browser profiles or sign out between roles using the initial at the top right. Log in as the Orbit Studio poster. Publish a task with a future deadline.
2. Log in as student5. Open the task, add an optional message and click **Apply for task**. The application appears in **My work** with **Pending approval**.
3. As the poster, open **My tasks**, select the task and click **Review application**. Check the applicant's skills, public ratings and portfolio. Click **Accept application** to reserve a place or **Reject application** to decline.
4. After acceptance, the student can click **Check status** and submit an HTTP or HTTPS link. The poster can now request changes, reject the work or approve it with a rating.
5. Visit [/portfolio/student5](http://localhost:5000/portfolio/student5) as a guest. Hide the entry as its owner and refresh the guest view. An existing example is [/portfolio/student](http://localhost:5000/portfolio/student).
6. Register a new poster and verify it under **Users** as admin. Open **Reports** for the demo report. A signed-in user can also report a task or an account from the relevant detail page.

A pending application uses no slot. If the task fills, pending applicants can wait for a place to reopen. Closing the task ends pending applications. Existing accepted claims remain usable until the deadline. Accepting an application never creates a portfolio entry. Only approving the delivered work does that.

Saved task IDs are stored per browser, independent of login. Only open tasks are shown in Saved. Work links stay between the student, poster and authorized admins. Portfolios display snapshots of approved work and the poster’s assessment. Hours come from task estimates.

## Discover Talent

Open [Discover Talent](http://localhost:5000/discover) without signing in. Each post represents one public, approved project. Click the name or username to open the student's portfolio. **View project** shows the approval and the task brief when available. Submission links and notes stay private.

Search by name, username, headline, project, organization or skill. Use `@student` for an exact username match. Click a skill tag to filter by that skill, or combine category, skill and minimum rating in the filter panel. Sort by most recent or highest rated. The URL keeps the search and filters when you share it.

Students can set or clear an optional public headline of up to 100 characters under **My profile**. Existing accounts can leave it blank. Hiding a portfolio entry removes it from the feed on the next request. Inactive students are excluded.

![Discover Talent](docs/screens/discover.png)

## Recruiter walkthrough

1. [Register as a recruiter](http://localhost:5000/register?role=recruiter) and enter an organization. Existing databases can keep all their records. The sample recruiter is included only on a fresh seed.
2. In **Discover Talent**, search by student, skill or rating. Open a portfolio, or choose **Add to shortlist** directly on a project. Multiple projects by one student share one shortlist entry.
3. Choose **Invite** on a project, portfolio or [shortlist](http://localhost:5000/shortlist). Select an internship or job, enter the position and message, and optionally include a reply email.
4. In another browser profile, sign in as that student and open [Invitations](http://localhost:5000/invitations). Accept or decline the invitation. In the recruiter's **Invitations**, refresh to see the decision.

Recruiters supply their own organization details. Only the sender and recipient can read the invitation. Account emails stay private. One invitation can be pending per recruiter and student at a time. Accepting expresses interest and does not create a task, a portfolio entry or an employment contract.

## Configuration

Copy `.env.example` to `.env` to override defaults. Keep credentials out of Git.

| Setting | Purpose |
| --- | --- |
| MONGO_URI | Optional MongoDB Atlas or replica set URI including the database name, normally proofofwork. Multi-document transactions require a replica set or sharded cluster. An external database is never seeded on startup. |
| JWT_SECRET | Random signing secret. If omitted, a random development key is generated on each launch, so restarting ends existing sessions. |
| PORT / HOST | Defaults are 5000 and 127.0.0.1. |
| CLIENT_ORIGINS | Comma-separated allowed browser origins. The default includes localhost and 127.0.0.1 at the server port. |
| COOKIE_SECURE | Set true when serving over HTTPS. |

This is a local course demo. For an external deployment configure secrets, HTTPS, a managed database, production mode and a deliberate admin provisioning process. Keep demo credentials and the example seed data off public systems.

## Implementation map

- `public/index.html` loads `public/js/index.jsx`. Vite treats `public/` as the React source root. The compiled site is in `dist/`.
- `public/js/` pairs React screens with service files. For example, `taskUI.jsx` displays the board and `taskService.js` sends requests through `api.js`. Styles and artwork live in `public/css/` and `public/images/`.
- `app.js` mounts eight resource routers at `/api/v1`. The PDF covers all 42 endpoints, including the six recruitment endpoints on the final page.
- `middleware/` handles JWTs, roles, validation, request limits, sanitization, errors and pagination.
- `controllers/` contains named request handlers such as `loginUser` and `applyForTask` and `decideApplication`. Each route imports its controller directly. `models/` defines six indexed Mongoose schemas.
- `db/db.js` opens a shared MongoDB connection. `seed/` contains the demonstration data.

## Verification and report generation

```sh
npm test
npm run test:browser
npm run report
```

The API tests and browser workflow each start a fresh, temporary database independent of MONGO_URI. The browser test builds the SPA, uses port 5187 and refreshes the screenshots in `docs/screens`. The last command checks image loading and footer clearance and prints `docs/report.html` to PDF. These last two commands use installed Chrome via Playwright. Set BROWSER to msedge for an installed Edge channel.

The report uses the section from Assignment 03. Add the actual team names and registration numbers to the team element in `docs/report.html` before regenerating the PDF if required. The course also asks each student to demonstrate their own frontend and backend contributions during the viva.
