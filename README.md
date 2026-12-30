# TaskFlow

[![CI](https://github.com/Nabid96/task-management-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Nabid96/task-management-app/actions/workflows/ci.yml)

A responsive task management application built with vanilla JavaScript.

## Live demo

**[https://nabid96.github.io/task-management-app/](https://nabid96.github.io/task-management-app/)**

The live site is published with GitHub Pages. Task data stays in the current browser and is not synchronised across devices.

## Project overview

TaskFlow helps users organise daily work in the browser. It provides a dashboard for task statistics and completion progress, plus tools to create, edit, complete, search and manage tasks.

The application is a front-end project built with HTML, CSS and JavaScript. Task data is stored locally in the user's browser through `localStorage` and is not synchronised across devices or browsers.

## Screenshots

### Desktop dashboard

The desktop dashboard is the main TaskFlow workspace. It shows navigation, task statistics, completion progress and the current task list.

![TaskFlow desktop dashboard in light mode, showing task statistics, completion progress and the task list](docs/screenshots/dashboard-light.png)

*Desktop dashboard in light mode.*

![TaskFlow desktop dashboard in dark mode, showing the same statistics, progress and task list](docs/screenshots/dashboard-dark.png)

*Desktop dashboard in dark mode.*

### Responsive layouts

The tablet and mobile layouts keep the same task information while adapting navigation, statistics and controls to smaller screens.

<table>
  <tr>
    <td align="center" valign="top" width="40%">
      <img src="docs/screenshots/dashboard-tablet.png" alt="TaskFlow dashboard on a tablet viewport with stacked statistics and a compact navigation bar" width="280" />
      <p><em>Tablet dashboard</em></p>
    </td>
    <td align="center" valign="top" width="30%">
      <img src="docs/screenshots/dashboard-mobile.png" alt="TaskFlow dashboard on a mobile viewport with a stacked layout and full-width Add task button" width="170" />
      <p><em>Mobile dashboard</em></p>
    </td>
    <td align="center" valign="top" width="30%">
      <img src="docs/screenshots/tasks-mobile.png" alt="TaskFlow All tasks view on a mobile viewport showing search, filters and a task card" width="170" />
      <p><em>Mobile task list</em></p>
    </td>
  </tr>
</table>

### Add task

The Add task dialog collects the title, description, priority and due date before a task is saved.

![TaskFlow Add new task dialog with title, description, priority and due date fields](docs/screenshots/add-task.png)

*Add task dialog on the desktop dashboard.*

### Settings

The Settings view includes theme options, default task preferences and data management tools for export, import and clearing tasks.

![TaskFlow Settings view showing appearance, task preferences and data management controls](docs/screenshots/settings.png)

*Settings view with theme, preference and data management options.*

## Implemented features

- Dashboard statistics and completion progress
- Task creation, editing and deletion
- Task completion and pending status
- Priorities and deadlines
- Search, filtering and sorting
- Dashboard, All tasks, Pending, Completed and Settings views
- Browser `localStorage` persistence
- Light, dark and system themes
- Default task priority and sorting preferences
- JSON import and export
- Clear all tasks with confirmation
- Responsive layout for desktop, tablet and mobile viewports
- Accessibility features, including keyboard support, labels and dialog focus management

## Technologies used

- HTML5, CSS3 and JavaScript ES modules
- `localStorage` and JSON
- Git and GitHub
- Node.js and npm
- Vitest, jsdom, Playwright and axe-core
- GitHub Actions
- GitHub Pages

## Installation and local development

### Requirements

- Node.js **24.15.0 or later** within the Node.js 24 release line (`>=24.15.0 <25`)
- npm
- Python 3, used only to serve the app locally during manual development

### Clone the repository

```bash
git clone https://github.com/Nabid96/task-management-app.git
cd task-management-app
```

### Install dependencies

```bash
npm ci
npx playwright install chromium
```

On Linux, Playwright may also need operating system libraries:

```bash
npx playwright install --with-deps chromium
```

### Run the application locally

Serve the project over HTTP. Opening `index.html` directly from the file system is not supported for ES modules.

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

Port **8000** is reserved for manual development. Port **8001** is reserved for Playwright. The browser tests start their own HTTP server on port 8001 through `scripts/e2e-http-server.mjs`.

## Automated testing

The project currently has **172** unique automated tests: 89 Vitest tests and 83 Playwright tests.

| Layer | File | Tests | Purpose |
|---|---|---|---|
| Vitest smoke | `tests/smoke.test.js` | 2 | Confirms Vitest and jsdom can run |
| Unit | `tests/unit/taskflow-helpers.test.js` | 31 | Tests pure helper functions such as date and import validation |
| Core integration | `tests/integration/core-application.test.js` | 23 | Tests task CRUD, search, sorting, statistics and persistence in jsdom |
| Settings integration | `tests/integration/settings.test.js` | 33 | Tests theme, preferences, import, export and clear-all behaviour in jsdom |
| Playwright smoke | `tests/e2e/smoke.spec.js` | 2 | Confirms the app loads in Chromium |
| Core end-to-end | `tests/e2e/core-application.spec.js` | 15 | Tests core task flows in a real browser |
| Settings end-to-end | `tests/e2e/settings.spec.js` | 26 | Tests Settings flows in a real browser |
| Responsive | `tests/e2e/responsive.spec.js` | 20 | Tests layout and controls at five viewport sizes |
| Accessibility | `tests/e2e/accessibility.spec.js` | 20 | Tests keyboard use, labels, dialogs and axe scans |

The 83 Playwright tests are the same suite in headed and headless modes. Headed mode opens a visible Chromium window; headless mode runs without a window.

### Test commands

```bash
npm test
npm run test:watch
npm run test:e2e
npm run test:e2e:headed
npm run test:e2e:ui
npm run test:e2e:report
```

- `npm test` runs the Vitest suite once
- `npm run test:watch` runs Vitest in watch mode
- `npm run test:e2e` runs Playwright headlessly
- `npm run test:e2e:headed` runs the same Playwright tests in a visible browser
- `npm run test:e2e:ui` opens Playwright interactive test mode
- `npm run test:e2e:report` opens the latest Playwright HTML report

## Manual testing

TaskFlow has been manually tested in Google Chrome and Microsoft Edge. Manual checks covered task creation, editing, completion and deletion, localStorage persistence, theme switching, JSON import and export, and navigation between views.

Responsive layout was also checked on mobile, tablet and desktop viewports.

## Continuous integration

GitHub Actions runs the CI workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

The workflow runs on:

- pushes
- pull requests
- manual `workflow_dispatch` runs

On each run it:

1. Checks out the repository on Ubuntu
2. Sets up Node.js 24 with npm caching
3. Installs dependencies with `npm ci`
4. Installs Chromium and required Linux dependencies
5. Runs the Vitest suite with `npm test`
6. Runs the headless Playwright suite with `npm run test:e2e`

The Playwright HTML report is uploaded as a downloadable artifact when it exists. If tests fail, screenshots and traces from `test-results/` are uploaded as well.

The CI badge above reports the latest workflow result on `main`. GitHub Actions CI has passed on `main`, with all 172 automated tests passing.

## Deployment

GitHub Actions automatically deploys TaskFlow to GitHub Pages after a successful CI run on `main`.

The deployment workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. Waits for the CI workflow to complete
2. Continues only when CI succeeded for a push to `main`
3. Publishes the tested commit when it is still the latest `main` commit
4. Deploys the static application files to [https://nabid96.github.io/task-management-app/](https://nabid96.github.io/task-management-app/)

Pull requests, feature branches and unsuccessful CI runs do not publish the live site.

## Responsive design and accessibility

Responsive tests cover these viewport sizes:

- 1440×900
- 1024×768
- 768×1024
- 390×844
- 320×568

Accessibility coverage includes:

- Keyboard navigation between the main views
- Visible focus indicators
- Accessible names and associated form labels
- Keyboard activation, including completing a task with Space
- Dialog focus management, Escape dismissal and focus restoration

The accessibility suite also includes **12** automated axe scans. These scans cover the Dashboard, a populated task list, Settings, and the Add task, Edit task and Clear all tasks dialogs in both light and dark themes. The scans use WCAG 2.2 AA-related rules supported by axe-core. Automated scans and keyboard tests support accessibility work; a full manual accessibility evaluation is still required.

## Project structure

```text
task-management-app/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── docs/
│   └── screenshots/
│       ├── add-task.png
│       ├── dashboard-dark.png
│       ├── dashboard-light.png
│       ├── dashboard-mobile.png
│       ├── dashboard-tablet.png
│       ├── settings.png
│       └── tasks-mobile.png
├── scripts/
│   └── e2e-http-server.mjs
├── tests/
│   ├── e2e/
│   │   ├── accessibility.spec.js
│   │   ├── core-application.spec.js
│   │   ├── responsive.spec.js
│   │   ├── settings.spec.js
│   │   └── smoke.spec.js
│   ├── fixtures/
│   │   └── tasks.js
│   ├── helpers/
│   │   └── load-taskflow.js
│   ├── integration/
│   │   ├── core-application.test.js
│   │   └── settings.test.js
│   ├── unit/
│   │   └── taskflow-helpers.test.js
│   └── smoke.test.js
├── favicon.svg
├── index.html
├── package.json
├── package-lock.json
├── playwright.config.mjs
├── script.js
├── style.css
├── taskflow-helpers.js
├── vitest.config.mjs
└── README.md
```

## Current limitations

- Task data is stored locally in the user's browser and is not synchronised across devices
- There is no backend database or authentication
- Automated browser tests currently target Chromium
- Automated accessibility testing does not replace manual accessibility evaluation

## Future improvements

- React and TypeScript migration
- Backend API and database integration
- User authentication
- Additional cross-browser testing

## Author

Nabid Anjum
