# ProofOfWork viva guide

## Start with the problem

A student can demonstrate experience by completing a small project for a verified organization. The poster reviews the work. When they approve it, the platform adds a verified entry to the student's portfolio. The student chooses which entries to share.

## Where to find the main features

| File | What to explain |
| --- | --- |
| [taskUI.jsx](../public/js/taskUI.jsx) | React displays a card for each task and updates the filters when the user searches. |
| [taskService.js](../public/js/taskService.js) | `getTasks` builds the query with `URLSearchParams` and requests matching tasks. |
| [routes/tasks.js](../routes/tasks.js) | `tasksRouter.get('/', getTasks)` connects the request to its controller. |
| [tasksController.js](../controllers/tasksController.js) | `claimTask` checks whether a student can take a task. A withdrawn claim can be reused. An active duplicate returns 409. |
| [authController.js](../controllers/authController.js) | Registration checks for duplicates and hashes the password. Login uses email and compares the password with the stored hash. |
| [requireAuth.js](../middleware/requireAuth.js) | The middleware verifies the JWT, loads the account and sets `req.user`. |
| [db/db.js](../db/db.js) | `getDBConnection` opens the shared MongoDB connection at startup. |

## Follow one click through the code

**Example — a student claims a task**

1. In [tasks.jsx](../public/js/tasks.jsx), find `handleClaim`. Clicking **Claim task** passes the task ID to the service.
2. In [taskService.js](../public/js/taskService.js), `claimTask(id)` calls `api('/tasks/' + id + '/claim', 'POST')`. [api.js](../public/js/api.js) adds the API prefix and sends the cookie with the request.
3. [app.js](../app.js) mounts `tasksRouter` at `/api/v1/tasks`. [routes/tasks.js](../routes/tasks.js) matches `POST /:id/claim`. Express puts the ID in `req.params.id`.
4. [requireAuth.js](../middleware/requireAuth.js) verifies the token and loads the active user. `requireRole('student')` checks their role. Calling `next()` passes control to the next function.
5. [tasksController.js](../controllers/tasksController.js) checks the deadline, free slots, previous claim and three-claim limit. It updates the [Task](../models/Task.js) and saves a [Submission](../models/Submission.js) in one transaction.
6. The API returns HTTP 201 and the claim in `data`. React reads `data._id` and opens the submission page.

**Try explaining the last slot.** Two students see one available place. The database update checks capacity again before incrementing the counter. Only one claim succeeds. The other gets HTTP 409. The student version update also makes simultaneous claims by one student recheck their active total.

## Know the other flows

| Action | Where to look | Rule to explain |
| --- | --- | --- |
| Log in | [login.jsx](../public/js/login.jsx) → [authService.js](../public/js/authService.js) → [loginUser](../controllers/authController.js) | Compare the submitted password with the bcrypt hash. Set a one-hour HTTP-only JWT cookie. |
| Restore login on refresh | [index.jsx](../public/js/index.jsx) → [checkAuth](../public/js/authService.js) → [getCurrentUser](../controllers/meController.js) | The browser sends the cookie. React stores the returned user in context. |
| Post a task | [taskForm.jsx](../public/js/taskForm.jsx) → [tasks router](../routes/tasks.js) | Only a verified poster can publish. The server checks 1–40 hours, 1–5 places and a future deadline. |
| Review work | [submissions.jsx](../public/js/submissions.jsx) → [reviewSubmission](../controllers/submissionsController.js) | Only the task's poster can review submitted work. Approval needs a rating. Rejection or revision needs feedback. Two revisions are allowed. |
| Share proof | [portfolio.jsx](../public/js/portfolio.jsx) → [getPortfolio](../controllers/portfoliosController.js) | A snapshot preserves the approved details. Only the owner can see hidden entries. Totals use all visible entries across pages. |
| Moderate reports | [reports.jsx](../public/js/reports.jsx) → [adminController.js](../controllers/adminController.js) | A report identifies one user or task. An admin can dismiss it, resolve it or take action. |

## Quick questions to practise

**Where does the program start?** [server.js](../server.js) connects to MongoDB and starts Express. [app.js](../app.js) attaches middleware and seven API routers. [public/index.html](../public/index.html) loads the React entry point.

**How does the form work?** In [common.jsx](../public/js/common.jsx), `handleSubmit` prevents the page reload and reads named inputs using `FormData`. The page supplies its own `onSave` function. In [hooks.jsx](../public/js/hooks.jsx), `useAction` disables repeated clicks and exposes errors.

**Where do you use React hooks?** `useState` remembers values such as the current page. `useEffect` loads data when inputs change. `useContext` lets the header and screens share the current user. `useData` combines state and an effect to load data through a service.

**How does Mongoose work?** Each model defines the structure of documents in a MongoDB collection. `findOne` retrieves a matching document. `create` inserts one. `populate` loads referenced data such as the poster's organization.

**Why validate twice?** Browser checks give quick feedback. Express validates incoming requests even if someone skips the form. Mongoose enforces constraints on stored documents.

**What is a transaction?** Related writes succeed or fail together. Approval writes the review and its portfolio entry together. The MongoDB transaction session groups database operations. The JWT identifies the signed-in user.

**What does an error mean?** 400 means invalid input, 401 means login is required or expired, 403 means permission denied, 404 means missing or hidden, 409 means a conflict and 429 means the request limit was reached.

## How does Discover Talent work?

Open [Discover Talent](http://localhost:5000/discover) as a guest. Search for `@student`, select **Design** and apply the filter. Open the project to read the brief or click the student's name to see their full public portfolio.

1. [discover.jsx](../public/js/discover.jsx) stores the filters in the URL and asks [portfolioService.js](../public/js/portfolioService.js) for six projects at a time.
2. [getTalentFeed](../controllers/portfoliosController.js) uses MongoDB aggregation. Each public approval already has a portfolio entry, so publishing a second copy is unnecessary.
3. `$match` filters projects, `$sort` orders them and `$lookup` finds the student. `$unwind` turns the single matching student into an object. The next filter excludes inactive students and checks the search text.
4. `$project` keeps the public fields. `$facet` returns one page and counts all matches for pagination. Private links and submission notes stay out of the feed.
5. A student can update the headline under **My profile**. The feed reads it from the student account. Hiding an entry removes it from the next feed request, including for the owner.

## Three-minute demo

1. Run `npm run dev`. Open [the task board](http://localhost:5000). Show search and the browser's Network tab.
2. Use `student5@proof.test` to claim an available Orbit Studio task. Submit a link. Remember the task title.
3. In a separate browser profile use `poster@proof.test`. Open **My tasks**, select the same task and approve the student's submission.
4. Open [the student's portfolio](http://localhost:5000/portfolio/student5) as a guest. Hide the entry as the student, refresh the guest view and explain the changed totals.
5. If asked about moderation, sign in as `admin@proof.test`. Open **Users** or **Reports**.

All three demo passwords are `Proof123!`. The login limit is five attempts per IP in ten minutes, including successful logins. Keep each role signed in during practice.
