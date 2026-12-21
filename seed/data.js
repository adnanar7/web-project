import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'
import { Task } from '../models/Task.js'
import { Submission } from '../models/Submission.js'
import { PortfolioEntry, snapshot } from '../models/PortfolioEntry.js'
import { Report } from '../models/Report.js'
import { transaction } from '../db/db.js'

const briefs = [
  [
    'Design a mobile onboarding flow',
    'design',
    'Figma,UI/UX,Prototyping',
    6,
    5,
    3,
    'Create a three-screen welcome flow for a student budgeting app. Show how users set a savings goal, choose categories and reach their dashboard. Share a clickable prototype with reusable components.',
  ],
  [
    'Build a responsive landing page',
    'development',
    'React,Tailwind CSS,JavaScript',
    10,
    8,
    2,
    'Build a launch page for a campus hackathon with a schedule, speaker cards and a registration form with client-side validation. Include a public repository and instructions for running the site.',
  ],
  [
    'Analyze customer churn data',
    'data',
    'Python,Pandas,Data visualization',
    8,
    6,
    4,
    'Use a public telecom churn dataset to compare retention by plan type and tenure. Share a notebook with three annotated charts and a short summary of the strongest patterns.',
  ],
  [
    'Write a product launch article',
    'writing',
    'Copywriting,SEO',
    3,
    4,
    2,
    'Introduce our new shared calendar for student teams in a 600-word blog post. Include a headline, a concrete example, a meta description and a call to action.',
  ],
  [
    'Research student spending habits',
    'research',
    'Survey design,Research',
    12,
    12,
    5,
    'Review three recent open reports on student budgets. Summarize common spending categories and draft a short anonymous survey. Include citations in your report.',
  ],
  [
    'Create a social media kit',
    'design',
    'Canva,Branding',
    5,
    9,
    1,
    'Design a coherent set of three square campaign posts and a story template for our mentorship drive. Include editable links and a short style guide.',
  ],
  [
    'Automate a weekly CSV report',
    'development',
    'Python,Automation',
    4,
    7,
    2,
    'Write a command line script that groups sample transactions by week and exports totals as CSV. Include a synthetic fixture, tests and a short README.',
  ],
  [
    'Clean a public housing dataset',
    'data',
    'Excel,Data cleaning',
    4,
    8,
    3,
    'Find an open housing dataset, standardize its dates and handle missing values. Submit a cleaned workbook and a sheet documenting each transformation.',
  ],
  [
    'Plan a campus demo day',
    'other',
    'Event planning,Notion',
    6,
    11,
    3,
    'Prepare a run sheet for a four-hour student showcase with ten teams and three judges. Include a timeline, volunteer roles and a contingency plan.',
  ],
  [
    'Audit an app for accessibility',
    'research',
    'Accessibility,UX research',
    9,
    14,
    2,
    'Evaluate the keyboard navigation and contrast of a public university website. Submit a prioritized list of findings with reproducible steps and suggested fixes.',
  ],
  [
    'Illustrate a set of achievement badges',
    'design',
    'Illustrator,SVG',
    7,
    10,
    2,
    'Create five badges for learning milestones in a consistent visual style. Share a link to the vector files and show a preview at small sizes.',
  ],
  [
    'Write API quickstart documentation',
    'writing',
    'Markdown,Technical writing',
    3,
    6,
    3,
    'Write a beginner-friendly guide to fetching an open weather dataset. Explain the request format and include an example response and a troubleshooting section.',
  ],
  [
    'Build a study timer',
    'development',
    'JavaScript,CSS',
    8,
    13,
    1,
    'Build an accessible focus timer with adjustable intervals, pause and reset controls. Include a demo link and explain how you handle background tabs.',
  ],
  [
    'Compare three scheduling tools',
    'research',
    'Research,Spreadsheets',
    2,
    5,
    2,
    'Compare free scheduling tools for a small university club. Use a shared spreadsheet with citations, decision criteria and a short recommendation.',
  ],
  [
    'Visualize library usage',
    'data',
    'SQL,Tableau',
    11,
    14,
    3,
    'Create a synthetic library check-out log and write queries for peak hours and popular subjects. Submit a dashboard and the SQL used to prepare it.',
  ],
  [
    'Edit a volunteer handbook',
    'writing',
    'Editing,English',
    4,
    9,
    2,
    'Draft and edit a two-page onboarding guide for new society volunteers. Cover their first meeting, team roles and how to request support.',
  ],
  [
    'Prepare a workshop agenda',
    'other',
    'Facilitation,Planning',
    3,
    8,
    4,
    'Plan a 90-minute workshop on career planning. Share timings, facilitator notes and a short participant feedback form.',
  ],
  [
    'Prototype a course search tool',
    'development',
    'React,TypeScript',
    16,
    16,
    2,
    'Create a searchable directory of ten sample courses with sorting and filters for credits and departments. Share a repository with setup instructions.',
  ],
  [
    'Design a mentor directory',
    'design',
    'Figma,UI/UX',
    8,
    7,
    1,
    'Create desktop and mobile mockups of a searchable mentor directory. Include a profile card, search filters and a no-results state.',
  ],
  [
    'Build an event registration form',
    'development',
    'React,JavaScript',
    5,
    9,
    1,
    'Create a responsive sign-up form with field validation, a summary view and keyboard support. Submit a link to your repository.',
  ],
  [
    'Explore survey responses',
    'data',
    'Python,Pandas',
    6,
    9,
    1,
    'Summarize a sample student survey with Python. Explain your cleaning choices and publish a notebook with charts and commentary.',
  ],
]
export async function seed() {
  const password = await bcrypt.hash('Proof123!', 10)
  await transaction(async (session) => {
    const account = (name, username, role, extra) => ({
      name,
      username,
      email: username + '@proof.test',
      role,
      password,
      ...extra,
    })
    const people = await User.insertMany(
      [
        account('Platform Admin', 'admin', 'admin'),
        ...['Orbit Studio', 'Stackline', 'Datawave'].map((organization, i) =>
          account(
            ['Areeba Shah', 'Omar Ali', 'Sara Hasan'][i],
            ['poster', 'stackline', 'datawave'][i],
            'poster',
            { organization, isVerified: true },
          ),
        ),
        ...[
          'Zara Ahmed',
          'Hamza Khan',
          'Ayesha Noor',
          'Hassan Ali',
          'Maha Tariq',
          'Saad Raza',
          'Hira Khan',
          'Daniyal Shah',
        ].map((name, i) =>
          account(name, i ? 'student' + (i + 1) : 'student', 'student', {
            institution: 'COMSATS University Islamabad',
            headline: [
              'Frontend developer · React & UI design',
              'Research assistant',
              'Student researcher',
              'Data analyst · SQL & Tableau',
            ][i],
            skills: i ? ['Research'] : ['React', 'Figma', 'Python'],
            bio: i
              ? ''
              : 'Computer science student building accessible web experiences and exploring data visualization.',
          }),
        ),
      ],
      { session, ordered: true },
    )
    await new User(
      account('Sana Malik', 'recruiter', 'recruiter', {
        organization: 'Indus Labs',
      }),
    ).save({ session })
    const posters = people.slice(1, 4),
      students = people.slice(4)
    const tasks = await Task.insertMany(
      briefs.map(([title, category, tags, estimatedHours, days, maxClaims, description], i) => ({
        title,
        description,
        category,
        estimatedHours,
        maxClaims,
        skillsRequired: tags.split(','),
        poster: posters[i % 3].id,
        createdAt: new Date(Date.now() - i * 3600000),
        deadline: new Date(Date.now() + days * 86400000),
      })),
      { session, ordered: true },
    )
    for (const [i, j, status] of [
      [0, 1, 'submitted'],
      [2, 2, 'claimed'],
      [2, 3, 'claimed'],
      [3, 0, 'claimed'],
      [4, 0, 'submitted'],
      [5, 0, 'revision_requested'],
      [6, 0, 'rejected'],
      [7, 0, 'withdrawn'],
      [18, 0, 'approved'],
      [19, 0, 'approved'],
      [20, 0, 'approved'],
      [14, 3, 'approved'],
    ]) {
      const task = tasks[i],
        delivered = !['claimed', 'withdrawn'].includes(status),
        reviewed = ['approved', 'rejected', 'revision_requested'].includes(status)
      const sub = await new Submission({
        task: task.id,
        student: students[j].id,
        status,
        appliedAt: new Date(),
        claimedAt: new Date(),
        submissionLink: delivered ? 'https://example.org/demo/' + i : undefined,
        note: delivered ? 'The linked demo includes my work and a short explanation.' : '',
        submittedAt: delivered ? new Date() : undefined,
        reviewedAt: reviewed ? new Date() : undefined,
        revisionCount: status === 'revision_requested' ? 1 : 0,
        feedback:
          status === 'approved'
            ? [
                'Clear layout and thoughtful use of mobile space.',
                'Great keyboard support and useful inline feedback.',
                'The charts made the findings easy to understand.',
              ][i % 3]
            : status === 'rejected'
              ? 'The sample did not include tests.'
              : status === 'revision_requested'
                ? 'Please add a story template in portrait format.'
                : '',
        rating: status === 'approved' ? (i === 20 ? 4 : 5) : undefined,
      }).save({ session })
      if (status === 'approved')
        await new PortfolioEntry(snapshot(task, sub, posters[i % 3])).save({ session })
      if (!['withdrawn', 'rejected'].includes(status)) {
        task.claimsCount++
        if (task.claimsCount === task.maxClaims) task.status = 'filled'
        await task.save({ session })
      }
    }
    await new Report({
      reporter: students[2].id,
      reportedTask: tasks[9].id,
      reason: 'misleading_task',
      details: 'Please check whether the scope fits the stated hours.',
    }).save({ session })
  })
}
