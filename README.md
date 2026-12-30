# CampusTask - Student Project Task Manager

CampusTask is a full-stack student project and team task manager for the CSE 3292 assignment. The browser UI is vanilla HTML, CSS, and JavaScript. An Express REST API stores tasks in SQLite using `better-sqlite3`.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

From the `todo-app` directory, install the packages and start the server:

```text
npm install
npm start
```

Open [http://127.0.0.1:5050](http://127.0.0.1:5050). The server creates `tasks.db` and its `tasks` table automatically on first startup. Keep the server running while using the app. The database file is local to this project folder.

## Features

- Create, view, edit, complete/uncomplete, and delete tasks through the API.
- Persistent SQLite storage, title search, and All / Active / Completed filters.
- Low / Medium / High priority, due dates, overdue and due-today badges.
- Task totals, progress indicator, animated interactions, responsive layout, and dark mode.
- Live JSON Inspector shows the most recent API request and response.
- Six standalone learning pages in `steps/`, from HTML structure through API-backed CRUD.

## REST API

All request and response bodies use JSON. Task titles are trimmed and limited to 160 characters. Priority must be `Low`, `Medium`, or `High`. Dates use `YYYY-MM-DD`; an empty string or `null` means no due date.

| Method | Path | Purpose | Success response |
|---|---|---|---|
| `GET` | `/api/tasks` | List tasks | `200` and an array of tasks |
| `POST` | `/api/tasks` | Create a task | `201` and the created task |
| `PUT` | `/api/tasks/:id` | Update one or more task fields | `200` and the updated task |
| `DELETE` | `/api/tasks/:id` | Delete a task | `200` and a confirmation object |

Example create request:

```json
{
  "title": "Submit DBMS assignment report",
  "priority": "High",
  "dueDate": "2026-12-31"
}
```

The task object contains `id`, `title`, `completed`, `priority`, `dueDate`, and `createdAt`. Invalid input returns JSON with an `error` field and an appropriate `400` status. Missing task IDs return `404`.

## Database compatibility

The existing `tasks` table remains the source of truth. This project does not add `users` or `categories` tables or modify the task schema: adding foreign-key columns to a previously created `tasks.db` would require a data migration and could make existing databases unreadable. The current single-user assignment remains fully functional without that migration.

## Step-by-step lessons

Open these pages through the running server:

1. `/steps/step1_html_only.html` — semantic HTML structure.
2. `/steps/step2_html_css.html` — internal CSS and responsive styling.
3. `/steps/step3_html_css_js.html` — in-memory add, complete, and delete.
4. `/steps/step4_api_json.html` — fetch and inspect `GET /api/tasks`.
5. `/steps/step5_crud_create.html` — create tasks with `POST`.
6. `/steps/step6_crud_update_delete.html` — full API CRUD.

The first three lesson pages run by themselves in a browser. The API lessons require the CampusTask server.
