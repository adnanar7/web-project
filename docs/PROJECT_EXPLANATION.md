# ProofOfWork — Complete project explanation

**CSC336 Web Technologies · Viva study guide**

Start with the example in [section 2](#2-follow-one-project). Then open the files in [section 7](#7-follow-the-apply-button-through-the-code) and explain what happens when a student clicks **Apply for task**. That one action connects React, Express and MongoDB.

For a shorter revision session, use the [viva walkthrough](VIVA.md). For installation and configuration, see the [README](../README.md).

## 1. What problem does ProofOfWork solve?

A student can write “I know JavaScript” on a CV. An interviewer may still want to know what the student built, who reviewed it and how well it met the brief.

ProofOfWork is a micro-internship platform. A verified organization publishes a small task. A student applies. If the poster accepts the application, the student can complete the work and submit a link. If the organization approves the work, the system adds a project to the student's portfolio. A recruiter can then find the public entry through **Discover Talent**.

**What does approval prove?** It records that the verified poster account accepted a submission from that student account. It gives the interviewer a concrete project to discuss. The platform cannot independently establish who wrote every line of code.

## 2. Follow one project

There are four account roles. Visitors can also browse public projects without signing in.

| Person | What they do |
| --- | --- |
| Student | Finds tasks, applies for a place, submits work, responds to feedback and controls portfolio visibility. |
| Poster | Represents an organization. After admin verification, publishes tasks, selects applicants and reviews their work. |
| Admin | Verifies posters, manages accounts and handles reports about users or tasks. |
| Recruiter | Finds students through Discover Talent, shortlists them and sends internship or job invitations. |

### Example from publishing to approval

1. **Orbit Studio** registers as a poster. An admin verifies the account.
2. The poster publishes **Build a responsive landing page** under Development. The skills are HTML, CSS and JavaScript. It sets five estimated hours, two claim slots and a 30 December deadline.
3. **Hammad** applies and adds a short message. Both places are still available. Orbit Studio checks his skills, portfolio and average public rating. Once the poster accepts Hammad, one place remains.
4. Hammad builds the page and submits a GitHub link. The status becomes `submitted`.
5. Orbit Studio requests a revision and writes “The navigation overlaps the logo on mobile.” Hammad fixes it and resubmits before the deadline.
6. Orbit Studio approves the work and gives it five stars. The server creates a portfolio entry. A recruiter can find that public project by searching for `@hammad`.

**Estimated hours** tell students roughly how much effort the work may take. Five hours is an estimate. The **deadline** is the last time they can submit. **Claim slots** tell students how many people can take the task. Two slots allow two students to submit separate solutions.

```text
Poster publishes a task
        ↓
Student applies → poster reviews application
                     ├─ Reject → no slot used
                     └─ Accept → slot reserved → student submits work
                                                    ├─ Approve → portfolio entry
                                                    ├─ Revise  → student resubmits
                                                    └─ Reject  → slot released
```

## 3. Which technologies do we use?

**MERN** stands for MongoDB, Express, React and Node.js. JavaScript runs in the browser and on the server.

| Technology | Job in this project |
| --- | --- |
| React | Renders pages, forms, cards and buttons. Updates what the user sees when data changes. |
| React Router | Chooses which page to show for a browser URL such as `/discover`. |
| Vite | Transforms JSX during development, refreshes the page as code changes and builds the frontend for deployment. |
| Tailwind CSS and custom CSS | Handle layout, spacing, colours and responsive styles. |
| Fetch | Sends HTTP requests from the browser to the backend. |
| Node.js | Runs the server's JavaScript outside the browser. |
| Express | Matches incoming requests to routes and runs middleware and controllers. |
| MongoDB | Stores accounts, tasks, submissions, portfolio entries, reports and invitations as documents. |
| Mongoose | Defines the shape of those documents and gives the server methods to read and write them. |
| Zod | Checks incoming data against rules before a controller uses it. |
| bcryptjs and JSON Web Tokens | Hash passwords and support signed login sessions. |

```text
Browser                                      Server                      Database
React page → service → fetch request   →   Express → controller → Mongoose → MongoDB
React updates the page                 ←   JSON response       ← query result
```

**Example.** React displays “1 spot left.” Express checks whether a spot is still available when the poster accepts a student. MongoDB stores the new count. Sending an application by itself leaves the count unchanged.

## 4. Where does the code live?

```text
ProofOfWork/
├── server.js             Starts the application
├── app.js                Configures Express
├── db/                   Connects to MongoDB and runs transactions
├── routes/               Matches HTTP methods and URLs
├── middleware/           Checks identity, permissions and input
├── controllers/          Implements the rules for each action
├── models/               Defines the database documents
├── public/
│   ├── index.html        HTML page that loads React
│   ├── js/               React components, hooks and API services
│   ├── css/              Styles
│   └── images/           Visual assets
├── seed/                 Sample data
├── tests/                API checks, browser checks and report tools
├── docs/                 Study guides, screenshots and report
├── package.json          Dependencies and npm commands
├── vite.config.js        Frontend build configuration
└── .env.example          Example environment settings
```

### What happens when I run the project?

From the project root, install dependencies with `npm ci` on first setup. Then run `npm run dev` and open [localhost on port 5000](http://localhost:5000).

1. [package.json](../package.json) maps `npm run dev` to `node server.js --dev`.
2. [server.js](../server.js) asks [db/db.js](../db/db.js) to connect to MongoDB. If `MONGO_URI` is configured, the app uses that database.
3. With the default local setup, the project downloads a MongoDB binary on first use and starts a local replica set. It stores development data in `.local/data`. This setup needs no separate manual MongoDB installation.
4. If the default local database has no users, [seed/data.js](../seed/data.js) supplies sample records.
5. [app.js](../app.js) configures Express middleware and API routes. In development, the server also starts Vite for the frontend. The server listens for requests and periodically closes expired tasks.

### How the backend is organized

Think of the question “Can Hammad apply for this task?”

| Layer | Question it answers | Example |
| --- | --- | --- |
| Route | Which code handles this URL and method? | [routes/tasks.js](../routes/tasks.js) matches `POST /:id/claim`. |
| Middleware | Who is asking, and may they use this route? | [requireAuth.js](../middleware/requireAuth.js) checks the session and student role. |
| Controller | Is this application allowed? | [tasksController.js](../controllers/tasksController.js) checks the deadline, available places and earlier claims. |
| Model | What data do we store and what constraints apply? | [Submission.js](../models/Submission.js) defines the student, task and submission status. |

In Express, `next()` passes control to the next middleware or controller. A failed check can send an error response or call `next(err)` to pass the problem to the error handler. [validators.js](../middleware/validators.js) defines the input rules. [http.js](../middleware/http.js) contains shared validation, error and pagination helpers.

The following line in `app.js` gives every task route a common prefix.

```js
app.use('/api/v1/tasks', tasksRouter)
```

| Route file | Responsibilities |
| --- | --- |
| [auth.js](../routes/auth.js) | Registration, login, logout and password changes |
| [users.js](../routes/users.js) | Accounts and profiles |
| [tasks.js](../routes/tasks.js) | Browse, create, edit, close, delete and apply for tasks |
| [submissions.js](../routes/submissions.js) | Submit, withdraw and review work |
| [portfolios.js](../routes/portfolios.js) | Public feed, individual portfolios and visibility |
| [reports.js](../routes/reports.js) | Report a problem and track reports |
| [recruitment.js](../routes/recruitment.js) | Private shortlist and invitations |
| [admin.js](../routes/admin.js) | Verification, user management and moderation |

A controller uses the request (`req`) to decide what to do and the response (`res`) to send the result. This simplified version of `getTasks` shows the basic idea. The actual controller also applies filters, sorting and pagination.

```js
async function getTasks(req, res) {
  const tasks = await Task.find()
  res.json({ success: true, data: tasks })
}
```

### Where to find a frontend feature

| Files in `public/js/` | What to look for |
| --- | --- |
| [index.jsx](../public/js/index.jsx) | Main React app, page routes and current session |
| [login.jsx](../public/js/login.jsx), [authUI.jsx](../public/js/authUI.jsx) | Login and registration |
| [taskUI.jsx](../public/js/taskUI.jsx), [tasks.jsx](../public/js/tasks.jsx), [taskForm.jsx](../public/js/taskForm.jsx) | Task board, details, poster dashboard and editor |
| [submissions.jsx](../public/js/submissions.jsx) | Student submissions and poster reviews |
| [portfolio.jsx](../public/js/portfolio.jsx), [discover.jsx](../public/js/discover.jsx) | Individual portfolios and the public project feed |
| [account.jsx](../public/js/account.jsx), [admin.jsx](../public/js/admin.jsx), [reports.jsx](../public/js/reports.jsx) | Settings, admin tools and reports |
| [common.jsx](../public/js/common.jsx), [hooks.jsx](../public/js/hooks.jsx) | Shared interface elements and reusable React logic |
| [api.js](../public/js/api.js), [taskService.js](../public/js/taskService.js), [submissionService.js](../public/js/submissionService.js) | Shared request code and functions for particular API calls |

## 5. How is the database designed?

MongoDB groups related documents into collections. A Mongoose **schema** defines fields and rules. A **model** uses that schema to query and change the collection. For example, `Task.findById(id)` looks up one task.

These are shortened examples of five of the six document types. The short IDs make it easy to follow the relationships. MongoDB uses ObjectIds in the application.

```js
// User — the student's account
{
  _id: '101', name: 'Hammad Ali', username: 'hammad',
  email: 'hammad@example.test', password: '<bcrypt hash>',
  role: 'student', headline: 'Frontend Developer',
  institution: 'COMSATS', skills: ['HTML', 'CSS', 'JavaScript'], isActive: true
}

// Task — created by the poster whose account ID is 102
{
  _id: '201', poster: '102', title: 'Build a responsive landing page',
  category: 'development', skillsRequired: ['HTML', 'CSS', 'JavaScript'],
  estimatedHours: 5, maxClaims: 2, claimsCount: 1, status: 'open'
}

// Submission — one student's work on the task, shown after review
{
  _id: '301', task: '201', student: '101',
  submissionLink: 'https://github.com/example/landing-page',
  status: 'approved', rating: 5, feedback: 'Excellent mobile layout.'
}

// PortfolioEntry — the record created at approval
{
  student: '101', poster: '102', task: '201', submission: '301',
  title: 'Build a responsive landing page',
  posterOrganization: 'Orbit Studio', rating: 5, isPublic: true
}

// Report — a separate example of a student reporting a suspicious task
{
  reporter: '101', reportedTask: '202', reason: 'spam', status: 'pending'
}
```

### How the records connect

- One [User](../models/User.js) with the poster role can publish many [tasks](../models/Task.js).
- One task can receive work from several students. One student can work on several tasks. A [submission](../models/Submission.js) connects one student to one task.
- A unique database index on `{ task: 1, student: 1 }` prevents two separate submission records for the same pair. Applying again after withdrawal reuses the record and requires a new decision.
- An approved submission generates one [portfolio entry](../models/PortfolioEntry.js). The unique `submission` field prevents a second entry for the same work.
- A [report](../models/Report.js) identifies the reporter and exactly one target, either a task or a user.

- The sixth model, [Invitation](../models/Invitation.js), connects a recruiter and student. It records a job or internship invitation and its outcome independently of any task.

**Why separate Task and Submission?** Orbit Studio writes the brief once. If Hammad and another student are both accepted, they share the brief but each needs their own link, status, feedback and rating.

## 6. How does login work?

**Authentication** answers “Who are you?” **Authorization** answers “What are you allowed to do?” A logged-in student can apply for a task. Only the poster who owns the task can review the student's work.

### Registration

[authController.js](../controllers/authController.js) checks for an existing account after input validation. It hashes the password before creating the user.

```js
const hashed = await bcrypt.hash(password, 10)
const user = await User.create({ name, email, username, password: hashed, role, organization })
```

The number `10` controls the cost of hashing. The database stores the resulting hash. A new poster must wait for admin verification before publishing.

### Login and later requests

1. The browser submits the email and password through [authService.js](../public/js/authService.js).
2. The server looks up the user by email. The User schema normally hides the password hash, so the login query explicitly asks for it.
3. After checking the account exists, the server compares the entered password with the saved hash using bcrypt.

```js
const user = await User.findOne({ email }).select('+password +sessionVersion')
// The controller checks that the user exists before this comparison.
const isValid = await bcrypt.compare(password, user.password)
```

4. For a valid, active account, `signIn` creates a signed **JSON Web Token (JWT)** containing the user ID, role and session version. It expires after one hour. The server sends it in an HTTP-only cookie with `SameSite=Strict`.
5. The browser includes the cookie on subsequent requests. [requireAuth.js](../middleware/requireAuth.js) verifies the signature and expiry, loads the current account, checks the session version and account status, then sets `req.user`.
6. Logging out clears the cookie. Changing the password increments `sessionVersion` so older tokens stop working.

**Why load the account again?** An admin could deactivate a user after login. Reading the current account lets the server enforce that change on the next protected request.

## 7. Follow the Apply button through the code

### Step 1. React collects an optional message

In [tasks.jsx](../public/js/tasks.jsx), the student clicks **Apply for task**. The form calls this function.

```jsx
async function handleApply(fields) {
  const { data } = await applyForTask(task._id, fields)
  notify('Application sent')
  navigate('/submissions/' + data._id)
}
```

The outgoing ID identifies the task. The returned ID identifies the student's application. React waits for the server with `await` and opens the status page after a successful response.

### Step 2. The service sends the request

[taskService.js](../public/js/taskService.js) keeps the original claim URL so there is one way to apply.

```js
export function applyForTask(id, fields) {
  return api('/tasks/' + id + '/claim', 'POST', fields)
}
```

[api.js](../public/js/api.js) adds `/api/v1`, includes the session cookie and reads the JSON response. Express receives `POST /api/v1/tasks/:id/claim`.

### Step 3. The server creates a pending application

[routes/tasks.js](../routes/tasks.js) checks the login, student role and message length of up to 500 characters. [applyForTask](../controllers/tasksController.js) checks the deadline, open slots, previous applications and active student workload. It saves a Submission with status `pending` and returns HTTP 201. Both the interface and the server prevent delivery at this stage.

| Express value | Example |
| --- | --- |
| `req.params.id` | Task ID when applying, submission ID when deciding |
| `req.user` | Account loaded from the verified session |
| `req.body` | Application message or poster's decision |
| `req.query` | Status filter and page number |

![The student's pending application](screens/pending.png)

### Step 4. The poster chooses an applicant

In **My tasks**, the poster sees how many applications are waiting. Opening a task shows applicants, their messages, skills, public portfolio links and ratings. [ApplicationReview](../public/js/submissions.jsx) calls [decideApplication](../public/js/submissionService.js) with `accept` or `reject`.

```text
PATCH /api/v1/submissions/:id/application
```

[routes/submissions.js](../routes/submissions.js) requires a poster. [decideApplication](../controllers/submissionsController.js) also checks that the poster owns this task and the application is still pending. Rejection sets `declined` without using a place. Acceptance checks capacity again, reserves a place and sets `claimed`. The interface calls this status **Accepted**.

![The poster deciding whether to accept the applicant](screens/application.png)

### Step 5. The student submits work

The student opens **My work** or clicks **Check status**. After acceptance, [DeliveryForm](../public/js/submissions.jsx) appears. The server accepts a link only for `claimed` or `revision_requested` before the deadline. The poster reviews the finished work separately. Only approval of that work creates a portfolio entry.

## 8. Why use a database transaction?

Imagine the task has one place left. The server increases the count, but saving Hammad’s acceptance fails. Without a transaction, the task could appear full while Hammad has no submission.

A **transaction** groups related database writes. They all succeed together or MongoDB rolls them back. The shared `session` argument connects the operations to the same transaction.

| Action | Changes that must succeed together |
| --- | --- |
| Accept application | Reserve a place and save the accepted status. |
| Withdraw accepted work or reject delivery | Update the submission and release its place. |
| Approve | Save the review and create the portfolio entry. |

**What if the poster tries to accept two students for one spot?** Both applications can be pending. Both acceptance transactions must update the same task. When one succeeds, the competing transaction retries, sees the filled task and returns 409. The second application can wait for a vacancy.

**What if different posters accept one student at once?** Each acceptance also updates the student's version field (`__v`). Competing transactions recheck the active count when they retry. This protects the limit of three active tasks.

The transaction helper lives in [db/db.js](../db/db.js). Its local MongoDB replica set supports these transactions.

## 9. What do the statuses mean?

A **task status** describes the opportunity. A **submission status** describes one student's progress. A task can be `filled` even while both students are still working.

| Task status | Meaning |
| --- | --- |
| `open` | Students can apply for available places before the deadline. |
| `filled` | All places have been taken. |
| `closed` | The task no longer accepts applications. |
| `removed` | An admin removed the task. |

| Submission status | Meaning | Counts toward the student's limit of three? |
| --- | --- | --- |
| `pending` | The poster has yet to decide. | No |
| `declined` | The poster rejected the application. | No |
| `closed` | The task closed, expired or was removed while the application was pending. | No |
| `claimed` | The poster accepted the student and reserved a place. | Yes |
| `submitted` | The poster can review the work. | Yes |
| `revision_requested` | The student needs to make changes. | Yes |
| `approved` | The poster accepted the work and rated it. | No |
| `rejected` | The poster declined the work and gave feedback. | No |
| `withdrawn` | The claim ended before a final review. | No |

### Rules worth remembering

- A task allows **1–5 places**, **1–40 estimated hours** and up to **8 required skills**.
- A student can have **3 active claims** across tasks. Students can apply again after withdrawing if the task is still open. The poster must accept them again.
- Students submit or resubmit before the deadline. The poster can request **up to 2 revisions** before that deadline. After the deadline, the poster can still approve or reject submitted work.
- Approval requires a **rating from 1 to 5**. A revision request or rejection requires feedback.
- Withdrawing an accepted claim or rejecting delivered work frees a place. Pending applications never occupy one. A filled task reopens if its deadline is still ahead. Approval finishes the student's active claim and keeps that completed place occupied.

See [validators.js](../middleware/validators.js), [Submission.js](../models/Submission.js) and [submissionsController.js](../controllers/submissionsController.js) for these rules.

## 10. How does approved work become a portfolio entry?

The poster reviews the submission in [submissions.jsx](../public/js/submissions.jsx). The backend checks that the poster owns the task and that the work is ready for review. The approval branch of [reviewSubmission](../controllers/submissionsController.js) includes these lines.

```js
submission.status = 'approved'
submission.rating = rating
const details = snapshot(task, submission, req.user)
entry = new PortfolioEntry(details)
await entry.save({ session })
```

The controller saves the submission in the same transaction. [snapshot](../models/PortfolioEntry.js) copies details as they were at approval time.

| Source | What the portfolio keeps |
| --- | --- |
| Task | Title, category, required skills and estimated hours |
| Submission | Student, rating, poster feedback and review date |
| Poster account | Organization name and poster ID |
| Related records | References to the original task and submission |

If Orbit Studio later changes its organization name, the entry retains the name copied at approval. The student can hide or show the entry. They cannot assign themselves a rating or rewrite the poster's feedback through the portfolio API.

**Important for the viva.** The field `hoursSpent` comes from `task.estimatedHours`. The application does not track time. Likewise, `skillsDemonstrated` comes from the task's required skills. The poster reviews the completed submission as a whole.

## 11. How does Discover Talent work?

A visitor opens `/discover`. [discover.jsx](../public/js/discover.jsx) uses [portfolioService.js](../public/js/portfolioService.js) to request `GET /api/v1/portfolios/public/feed`. Each card represents one public approved project. A student with three public projects can appear three times. The visitor can then open `/portfolio/:username` to see that student's public work together.

Try searching for `@hammad` to find an exact username. Searching for `JavaScript` can match part of a skill, project title, student name, username, headline or organization. The visitor can also filter by category, skill and minimum rating, and sort by recency or rating.

### How MongoDB builds the feed

[getTalentFeed](../controllers/portfoliosController.js) uses an **aggregation pipeline**. Each stage takes the previous stage's result and performs one operation.

| Stage | Job |
| --- | --- |
| `$match` | Keep public entries matching the project filters. |
| `$sort` | Order those entries by approval date or rating. |
| `$lookup` | Use each entry's student ID to find the corresponding user account. |
| `$unwind` | Take the matching student out of the lookup result array. |
| `$match` | Keep active student accounts and apply the search text. |
| `$project` | Select the fields the public feed may display. |
| `$facet` | Return the current page and count all matching projects in one operation. |

The page asks for six projects at a time. On page 2, `$skip` skips the first six and `$limit` returns up to six more. Counting after the filters means hidden projects and inactive students stay out of the total.

A recruiter can see the student's name, username, headline, institution and public project details, including the rating and poster feedback. The feed leaves out the private submission link, student note, email and password.

### What changes when a recruiter signs in?

A visitor sees the projects and portfolios. A recruiter can also select **Add to shortlist** or **Invite**. For example, Sana sees Hammad's landing page and invites him to interview for a frontend internship.

1. [RecruitActions](../public/js/recruitment.jsx) sends the username to [the server](../controllers/recruitmentController.js). The server finds an active student and adds the ID to Sana's private shortlist. `$addToSet` avoids duplicates, even if she saves Hammad from several projects.
2. Sana selects **Internship** or **Job**, writes a position and message and optionally supplies a reply email. The server gets Sana's ID and organization from her signed-in account. Recruiters supply their own organization details.
3. The invitation starts as `pending`. A unique index allows only one pending invitation for that pair. Hammad opens **Invitations** and chooses **Accept invitation** or **Decline invitation**.
4. MongoDB updates the record only if the current student is the recipient and the invitation is still pending. Sana can refresh **Sent invitations** and filter by the result.

Accepting shows interest in the opportunity. It does not reserve a claim slot, approve work or share the student's login email.

## 12. How does React update the screen?

A **component** is a reusable part of the page, such as a task card. **Props** are values passed into a component. **State** is data React remembers between renders. A **hook** is a function a component uses to work with React features such as state or context.

```jsx
const [page, setPage] = useState(1)
```

Here, `page` starts at 1. Calling `setPage(2)` asks React to render again with the new page number. That lets the list show another set of results.

| React concept | Example in ProofOfWork |
| --- | --- |
| Props | A parent gives a task card the task it should display. |
| `useState` | Remembers the page number, current user or an error message. |
| `useEffect` | On startup, [index.jsx](../public/js/index.jsx) runs `checkAuth().then(setMe)` to restore the signed-in user. |
| `useContext` | Lets a component read a shared value such as the current session. |

[hooks.jsx](../public/js/hooks.jsx) groups logic that several components need.

- `useSession` reads the shared session through React context.
- `useData` loads information and tracks the result, loading state and errors.
- `useAction` sets a busy flag while a request runs and displays an error if it fails.
- `useFilters` keeps search filters in the URL so a bookmarked search or the browser's Back button can restore them.

**Where are saved tasks stored?** The browser keeps bookmarked task IDs in `localStorage` under `pow-saved`. A bookmark stays local to that browser. Applying for a task creates a server-side submission linked to the student account.

## 13. What is a REST API?

An API is how the frontend asks the backend to do something. The URL identifies the resource and the HTTP method describes the operation. **CRUD** stands for create, read, update and delete.

The project defines 42 API endpoints across eight route files. These are the ones to recognize first.

| Method | URL | Purpose |
| --- | --- | --- |
| GET | `/api/v1/tasks` | Read a list of tasks. |
| GET | `/api/v1/tasks/:id` | Read one task. |
| POST | `/api/v1/tasks` | Create a task. |
| PUT | `/api/v1/tasks/:id` | Edit a task. |
| DELETE | `/api/v1/tasks/:id` | Delete an eligible task with no claims. |
| POST | `/api/v1/tasks/:id/claim` | Apply with an optional message. |
| PATCH | `/api/v1/submissions/:id/application` | Accept or reject the application. |
| PATCH | `/api/v1/submissions/:id/submit` | Submit a link and note. |
| PATCH | `/api/v1/submissions/:id/review` | Approve, request changes or reject. |
| GET | `/api/v1/portfolios/public/feed` | Return public projects for Discover Talent. |
| PATCH | `/api/v1/portfolios/entries/:id/visibility` | Change whether the student's own entry is public. |
| GET | `/api/v1/recruitment/shortlist` | Read the signed-in recruiter's shortlist. |
| PUT or DELETE | `/api/v1/recruitment/shortlist/:username` | Add or remove a student. |
| GET or POST | `/api/v1/recruitment/invitations` | View personal invitations or send one as a recruiter. |
| PATCH | `/api/v1/recruitment/invitations/:id` | Accept or decline as the recipient. |

**Browser route or API route?** Opening `/discover` tells React Router to render the Discover page. That page calls `/api/v1/portfolios/public/feed` to get JSON from Express. A page can load successfully even if the request for its data fails.

### Common HTTP responses

| Code | Meaning in the application |
| --- | --- |
| 200 | The request succeeded, for example when loading tasks. |
| 201 | A record was created, for example a new application. |
| 400 | The request contains invalid input. |
| 401 | The user needs to log in or the session expired. |
| 403 | The account lacks permission for this action. |
| 404 | The requested route or record could not be found. |
| 409 | The request conflicts with the current state, such as a full task. |
| 429 | Too many requests arrived within the allowed time. |
| 500 | The server encountered an unexpected error. |

## 14. How does the backend protect the application?

| Control | What it does here |
| --- | --- |
| Password hashing | bcrypt stores a password hash and compares it during login. |
| Signed token and cookie | The server checks the token signature and expiry. The HTTP-only cookie keeps browser JavaScript from directly reading the token. |
| Role and ownership checks | A student can submit their own work. A poster can review work for their own tasks. |
| Poster verification | An admin must verify a poster before that account can publish tasks. |
| Validation and sanitization | Zod checks allowed values and lengths. Input helpers clean incoming values and handle unwanted query operators. |
| Helmet and CORS | Express sets security-related HTTP headers on API responses and checks request origins against the configuration. |
| Rate limiting | Limits repeated requests. Login and registration have additional limits. |
| Public field selection | The feed returns only selected project and student details. |

**Why check permissions on the server if React already hides the button?** The interface helps users find actions they can take. The server still checks every protected request because a client can send a request directly to the API.

See [app.js](../app.js), [requireAuth.js](../middleware/requireAuth.js), [http.js](../middleware/http.js) and [routes/auth.js](../routes/auth.js) for the implementation.

## 15. How should I prepare for the viva?

### A short introduction to say aloud

> ProofOfWork helps students build a portfolio from small projects reviewed by organizations. A verified poster publishes a task, chooses an applicant and reviews that student’s delivery. When the poster approves the work, our server creates a portfolio entry with the project details, rating and feedback. Recruiters can find students through Discover Talent, shortlist them and send job or internship invitations. We built the interface with React, the API with Node.js and Express, and the database layer with MongoDB and Mongoose.

### A five-minute demonstration

| Time | Show | Explain |
| --- | --- | --- |
| 1 minute | Task board and a task's details | Explain estimated effort, deadline and available places. |
| 1 minute | Student account | Apply for a task. Show that delivery is locked until acceptance. |
| 1 minute | Verified poster who owns the task | Accept the student. Submit a link as the student, then approve the work as the poster. |
| 1 minute | Student portfolio and Discover Talent | Search by `@username` as a visitor. Hide the entry as the student and refresh the public feed to show the difference. |
| 1 minute | Code in your editor | Trace the application from [tasks.jsx](../public/js/tasks.jsx) to [taskService.js](../public/js/taskService.js), [routes/tasks.js](../routes/tasks.js) and [tasksController.js](../controllers/tasksController.js). |

### How to explain the tests folder

The app starts through `server.js`. The `tests/` folder contains separate tools for checking the project and producing the report. You can run the app without running the tests.

| Command | What it runs |
| --- | --- |
| `npm test` | [API tests](../tests/api.test.js) exercise authentication, permissions, simultaneous acceptances, revisions, approval, privacy and other rules. |
| `npm run test:browser` | Builds the frontend and runs [browser checks](../tests/browser.js) with Playwright. |
| `npm run report` | Runs the [report script](../tests/report.js) to produce the project report. |

A useful test to describe is the last available slot. Two students apply. The test tries to accept both at once and checks that only one is accepted. This demonstrates why the backend needs the checks in [section 8](#8-why-use-a-database-transaction).

### Quick self-check

Try answering these without looking at the code.

1. **Why have both Task and Submission?** The task holds the shared brief. Each submission holds one student's work and review.
2. **Why is a submission created before uploading work?** It records the pending application. Only acceptance reserves a place. The student adds a link later.
3. **What stops a student from awarding themselves five stars?** The review route requires the poster role, and the controller checks task ownership.
4. **Why copy the project details on approval?** The entry preserves the details that the poster reviewed, even if a source record changes later.
5. **What is the difference between 401 and 403?** A missing or expired login gives 401. An authenticated user with the wrong permission gets 403.
6. **What can a recruiter actually verify?** A poster account approved a submission linked to the student. An interviewer can ask the student to explain the specific work and feedback.

If you remember one sequence, use it to explain any feature in the project.

```text
React component → service function → HTTP request
→ Express route → middleware → controller → Mongoose model → MongoDB
→ JSON response → React updates the screen
```

[Back to the README](../README.md) · [Short viva walkthrough](VIVA.md) · [Project report](ProofOfWork.pdf)
