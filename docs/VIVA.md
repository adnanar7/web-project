# ProofOfWork viva guide

## Start with the problem

A student can demonstrate experience by completing a small project for a verified organization. The poster reviews the work. When they approve it, the platform adds a verified entry to the student's portfolio. The student chooses which entries to share.

## Learn one request first

Start with **Apply for task**. Follow the same five questions for the other buttons.

| Question | Where to look | Example |
| --- | --- | --- |
| What did the user click? | React component | `handleApply` in [tasks.jsx](../public/js/tasks.jsx) |
| What did the browser send? | Service function | `applyForTask(id, fields)` sends a POST request in [taskService.js](../public/js/taskService.js) |
| Who can do this? | Route and middleware | [routes/tasks.js](../routes/tasks.js) requires a signed-in student |
| What rules apply? | Controller | [tasksController.js](../controllers/tasksController.js) checks availability, duplicates and the student's active claims |
| What changed in MongoDB? | Models | A pending submission stores the optional message. The number of occupied places stays the same. |

The browser and server both have a function named `applyForTask`. The browser function sends a request. Express receives it and calls the server function. To see the connection, open the browser's Network tab and click **Apply for task** once.

### Four values to recognize in Express

| Value | Meaning in this project |
| --- | --- |
| `req.params.id` | The ID in a route such as `/tasks/:id/claim` |
| `req.query` | Search and filter values after the question mark, such as `?category=design` |
| `req.body` | Fields the browser sent, such as a project link or rating |
| `req.user` | The signed-in account loaded by the server after it checks the token |

In a controller, read `check(condition, status, message)` as “continue only if this condition is true.” A failed check throws an error. The controller passes it to `next(err)`, and [http.js](../middleware/http.js) sends the error response.

## Where to find the main features

| File | What to explain |
| --- | --- |
| [taskUI.jsx](../public/js/taskUI.jsx) | React displays a card for each task and updates the filters when the user searches. |
| [taskService.js](../public/js/taskService.js) | `getTasks` builds the query with `URLSearchParams` and requests matching tasks. |
| [routes/tasks.js](../routes/tasks.js) | `tasksRouter.get('/', getTasks)` connects the request to its controller. |
| [tasksController.js](../controllers/tasksController.js) | `applyForTask` checks whether a student can take a task. A withdrawn claim can be reused. An active duplicate returns 409. |
| [authController.js](../controllers/authController.js) | Registration checks for duplicates and hashes the password. Login uses email and compares the password with the stored hash. |
| [requireAuth.js](../middleware/requireAuth.js) | The middleware verifies the JWT, loads the account and sets `req.user`. |
| [db/db.js](../db/db.js) | `getDBConnection` opens the shared MongoDB connection at startup. |

## Follow one click through the code

**Example — a student applies for a task**

1. In [tasks.jsx](../public/js/tasks.jsx), find `handleApply`. Clicking **Apply for task** passes the task ID and message to the service.
2. In [taskService.js](../public/js/taskService.js), `applyForTask(id, fields)` calls `api('/tasks/' + id + '/claim', 'POST', fields)`. [api.js](../public/js/api.js) adds the API prefix and sends the cookie with the request.
3. [app.js](../app.js) mounts `tasksRouter` at `/api/v1/tasks`. [routes/tasks.js](../routes/tasks.js) matches `POST /:id/claim`. Express puts the ID in `req.params.id`.
4. [requireAuth.js](../middleware/requireAuth.js) verifies the token and loads the active user. `requireRole('student')` checks their role. Calling `next()` passes control to the next function.
5. [applyForTask](../controllers/tasksController.js) checks the deadline, capacity, duplicate applications and the three-active-task limit. It saves a [Submission](../models/Submission.js) as `pending` and returns 201. React opens the application page without a delivery form.
6. The task owner checks the student's public ratings, skills and portfolio. [ApplicationReview](../public/js/submissions.jsx) sends `accept` or `reject` to `PATCH /api/v1/submissions/:id/application`.
7. [decideApplication](../controllers/submissionsController.js) checks ownership and pending status. Acceptance reserves a slot and unlocks work submission. Rejection leaves capacity unchanged.

**Try explaining the last slot.** Two students can apply for one place. If two acceptance requests arrive together, one transaction succeeds. The other returns 409. The remaining student can wait until a place opens. Updating the student record during acceptance also protects the three-task limit across simultaneous decisions.

## What happens after an application?

In [submissions.jsx](../public/js/submissions.jsx), `DeliveryForm` handles the student's link and note. `ReviewForm` handles the poster's decision. Both call [submissionService.js](../public/js/submissionService.js). The [submissions controller](../controllers/submissionsController.js) checks ownership and the current state before saving.

| Action | New submission status | What happens to the slot? |
| --- | --- | --- |
| Student applies | `pending` | Available |
| Poster declines application | `declined` | Unchanged |
| Task closes with a pending application | `closed` | No reservation |
| Poster accepts application | `claimed` | Occupied |
| Student withdraws a pending application | `withdrawn` | Unchanged |
| Student submits or resubmits | `submitted` | Still occupied |
| Poster requests a revision | `revision_requested` | Still occupied. Up to two revision requests are allowed. |
| Poster approves | `approved` | Stays occupied. A portfolio entry is created. |
| Poster rejects | `rejected` | Released |
| Student withdraws an active claim | `withdrawn` | Released. A later claim can reuse this record. |

**Example to practise.** A poster offers two places for a five-hour task. Three students can apply. Accepting one student leaves one place. Accepting a second fills the task. If one student withdraws before the deadline, `releaseSlot` reopens the filled task. Five hours is the estimated effort for the project. The deadline is the last time the student can submit.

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

**Where does the program start?** [server.js](../server.js) connects to MongoDB and starts Express. [app.js](../app.js) attaches middleware and eight API routers. [public/index.html](../public/index.html) loads the React entry point.

**How does the form work?** In [common.jsx](../public/js/common.jsx), `handleSubmit` prevents the page reload and reads named inputs using `FormData`. The page supplies its own `onSave` function. In [hooks.jsx](../public/js/hooks.jsx), `useAction` disables repeated clicks and exposes errors.

**Where do you use React hooks?** `useState` remembers values such as the current page. `useEffect` loads data when inputs change. `useContext` lets the header and screens share the current user. `useData` combines state and an effect to load data through a service.

**Why do the filters survive a refresh?** [SearchForm](../public/js/common.jsx) reads the search box. [useFilters](../public/js/hooks.jsx) writes the values to the URL. The board reads those values when it opens. The server validates the query in [validators.js](../middleware/validators.js), then `buildTaskFilter` creates the MongoDB conditions.

**How do the portfolio totals work?** [portfolioStats](../controllers/portfoliosController.js) counts every entry the visitor can see, even across pages. For three ratings of 4, 5 and 5 the average is 14 divided by 3, displayed as 4.67. The owner can see hidden entries, so the owner's totals may differ from a guest's.

**How does Mongoose work?** Each model defines the structure of documents in a MongoDB collection. `findOne` retrieves a matching document. `create` inserts one. `populate` loads referenced data such as the poster's organization.

**Why validate twice?** Browser checks give quick feedback. Express validates incoming requests even if someone skips the form. Mongoose enforces constraints on stored documents.

**What is a transaction?** Related writes succeed or fail together. Approval writes the review and its portfolio entry together. The MongoDB transaction session groups database operations. The JWT identifies the signed-in user.

**What does an error mean?** 400 means invalid input, 401 means login is required or expired, 403 means permission denied, 404 means missing or hidden, 409 means a conflict and 429 means the request limit was reached.

## How does Discover Talent work?

Open [Discover Talent](http://localhost:5000/discover) as a guest. Search for `@student`, select **Design** and apply the filter. Open the project to read the brief or click the student's name to see their full public portfolio.

1. [discover.jsx](../public/js/discover.jsx) stores the filters in the URL and asks [portfolioService.js](../public/js/portfolioService.js) for six projects at a time.
2. [getTalentFeed](../controllers/portfoliosController.js) uses MongoDB aggregation. Each public approval already has a portfolio entry, so publishing a second copy is unnecessary.
3. `projectFilter` selects public projects that meet the chosen filters. `$sort` orders them and `$lookup` finds the student. `$unwind` turns the matching student into an object. `studentFilter` excludes inactive students and checks the search text.
4. `$project` keeps only the fields listed in `publicFields`. `$facet` returns one page and counts all matches for pagination. Private links and submission notes stay out of the feed.
5. A student can update the headline under **My profile**. The feed reads it from the student account. Hiding an entry removes it from the next feed request, including for the owner.

## How does the recruiter role work?

**Poster or recruiter?** A poster assigns and evaluates a task. A recruiter uses approved work to find a student for a separate internship or job.

1. [RecruitActions](../public/js/recruitment.jsx) is shared by the feed, portfolio and shortlist. It calls [recruitmentService.js](../public/js/recruitmentService.js) to save a student or send an invitation.
2. [The recruitment routes](../routes/recruitment.js) check who is signed in. The [controller](../controllers/recruitmentController.js) uses `$addToSet` so a student appears only once on the recruiter's private shortlist. Removing a student uses `$pull`.
3. An [Invitation](../models/Invitation.js) stores both account IDs, the organization, position, type, message, optional reply address and status. The sender sees sent invitations. The student sees received invitations.
4. When the student responds, the update checks the invitation ID, signed-in student ID and `pending` status together. This prevents another student from answering and prevents a second decision.

**Demo.** Sign up as a recruiter, search for `@student`, save the student, then send an internship invitation. In a second browser profile, sign in as `student@proof.test` and accept it. Refresh the recruiter's Invitations page. No task slot or portfolio data changes.

## Three-minute demo

1. Run `npm run dev`. Open [the task board](http://localhost:5000). Show search and the browser's Network tab.
2. Use `student5@proof.test` to apply for an available Orbit Studio task. Point out the pending status.
3. In a separate browser profile use `poster@proof.test`. Open **My tasks**, select the same task and accept the application. As the student, click **Check status** and submit a link. Return to the poster to review and approve the delivered work.
4. Open [the student's portfolio](http://localhost:5000/portfolio/student5) as a guest. Hide the entry as the student, refresh the guest view and explain the changed totals.
5. If asked about moderation, sign in as `admin@proof.test`. Open **Users** or **Reports**.

All three demo passwords are `Proof123!`. The login limit is five attempts per IP in ten minutes, including successful logins. Keep each role signed in during practice.
