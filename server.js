"use strict";

const express = require("express");
const Database = require("better-sqlite3");
const path = require("node:path");

const app = express();
const PORT = Number(process.env.PORT) || 5050;
const MAX_TITLE_LENGTH = 160;
const VALID_PRIORITIES = new Set(["Low", "Medium", "High"]);
const database = new Database(path.join(__dirname, "tasks.db"));

database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
database.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    priority TEXT DEFAULT 'Medium',
    dueDate TEXT,
    createdAt TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb", strict: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/steps", express.static(path.join(__dirname, "steps")));

const queries = {
  all: database.prepare("SELECT id, title, completed, priority, dueDate, createdAt FROM tasks ORDER BY id DESC"),
  byId: database.prepare("SELECT id, title, completed, priority, dueDate, createdAt FROM tasks WHERE id = ?"),
  create: database.prepare("INSERT INTO tasks (title, completed, priority, dueDate) VALUES (?, 0, ?, ?)"),
  update: database.prepare("UPDATE tasks SET title = ?, completed = ?, priority = ?, dueDate = ? WHERE id = ?"),
  delete: database.prepare("DELETE FROM tasks WHERE id = ?")
};

function publicTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    priority: row.priority,
    dueDate: row.dueDate || "",
    createdAt: row.createdAt
  };
}

function validateTitle(value) {
  if (typeof value !== "string") return "Title is required and must be text.";
  const title = value.trim();
  if (!title) return "Title is required.";
  if (title.length > MAX_TITLE_LENGTH) return `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`;
  return null;
}

function validatePriority(value) {
  return typeof value === "string" && VALID_PRIORITIES.has(value);
}

function validateDueDate(value) {
  if (value === null || value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

function parseId(value) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

app.get("/api/tasks", (request, response, next) => {
  try {
    response.json(queries.all.all().map(publicTask));
  } catch (error) {
    next(error);
  }
});

app.post("/api/tasks", (request, response, next) => {
  try {
    const body = request.body || {};
    const titleError = validateTitle(body.title);
    if (titleError) return response.status(400).json({ error: titleError });

    const priority = body.priority === undefined ? "Medium" : body.priority;
    if (!validatePriority(priority)) {
      return response.status(400).json({ error: "Priority must be Low, Medium, or High." });
    }
    const dueDate = body.dueDate === undefined ? "" : body.dueDate;
    if (!validateDueDate(dueDate)) return response.status(400).json({ error: "Due date must be a valid YYYY-MM-DD date or empty." });

    const result = queries.create.run(body.title.trim(), priority, dueDate || null);
    response.status(201).json(publicTask(queries.byId.get(result.lastInsertRowid)));
  } catch (error) {
    next(error);
  }
});

app.put("/api/tasks/:id", (request, response, next) => {
  try {
    const id = parseId(request.params.id);
    if (id === null) return response.status(400).json({ error: "Task id must be a positive integer." });
    const existing = queries.byId.get(id);
    if (!existing) return response.status(404).json({ error: "Task not found." });

    const body = request.body || {};
    const allowed = ["title", "completed", "priority", "dueDate"];
    if (!allowed.some((key) => Object.prototype.hasOwnProperty.call(body, key))) {
      return response.status(400).json({ error: "Provide at least one task field to update." });
    }

    const title = body.title === undefined ? existing.title : body.title;
    const titleError = validateTitle(title);
    if (titleError) return response.status(400).json({ error: titleError });

    const completed = body.completed === undefined ? Boolean(existing.completed) : body.completed;
    if (typeof completed !== "boolean") return response.status(400).json({ error: "Completed must be true or false." });

    const priority = body.priority === undefined ? existing.priority : body.priority;
    if (!validatePriority(priority)) {
      return response.status(400).json({ error: "Priority must be Low, Medium, or High." });
    }

    const dueDate = body.dueDate === undefined ? (existing.dueDate || "") : body.dueDate;
    if (!validateDueDate(dueDate)) return response.status(400).json({ error: "Due date must be a valid YYYY-MM-DD date or empty." });

    queries.update.run(title.trim(), completed ? 1 : 0, priority, dueDate || null, id);
    response.json(publicTask(queries.byId.get(id)));
  } catch (error) {
    next(error);
  }
});

app.delete("/api/tasks/:id", (request, response, next) => {
  try {
    const id = parseId(request.params.id);
    if (id === null) return response.status(400).json({ error: "Task id must be a positive integer." });
    const result = queries.delete.run(id);
    if (result.changes === 0) return response.status(404).json({ error: "Task not found." });
    response.json({ message: "Task deleted.", id });
  } catch (error) {
    next(error);
  }
});

app.use("/api", (request, response) => {
  response.status(404).json({ error: "API endpoint not found." });
});

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, "body")) {
    return response.status(400).json({ error: "Request body must contain valid JSON." });
  }
  if (error.type === "entity.too.large") {
    return response.status(413).json({ error: "Request body is too large." });
  }
  console.error("Request failed:", error);
  response.status(500).json({ error: "An unexpected server error occurred." });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`CampusTask is ready at http://127.0.0.1:${PORT}`);
});

process.on("SIGINT", () => {
  database.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  database.close();
  process.exit(0);
});
