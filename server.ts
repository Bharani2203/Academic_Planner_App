import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("academic_planner.db");
db.pragma('foreign_keys = ON');
const JWT_SECRET = process.env.JWT_SECRET || "academic-planner-secret-key";

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    name TEXT,
    location TEXT
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    code TEXT,
    name TEXT,
    instructor TEXT,
    credits INTEGER,
    color TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS course_schedule (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER,
    day TEXT,
    start_time TEXT,
    end_time TEXT,
    room TEXT,
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    course_id INTEGER,
    title TEXT,
    description TEXT,
    priority TEXT,
    status TEXT,
    start_date TEXT,
    end_date TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    course_id INTEGER,
    name TEXT,
    date TEXT,
    room TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    message TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_read INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS grades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    course_id INTEGER,
    assessment_name TEXT,
    grade REAL,
    percentage REAL,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT,
    completed INTEGER DEFAULT 0,
    date TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    date TEXT,
    content TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS exam_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(exam_id) REFERENCES exams(id)
  );

  CREATE TABLE IF NOT EXISTS exam_resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER,
    type TEXT,
    url TEXT,
    name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(exam_id) REFERENCES exams(id)
  );

  CREATE TABLE IF NOT EXISTS timetable_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject_name TEXT NOT NULL,
    date TEXT NOT NULL,
    day_label TEXT,
    time_slot TEXT NOT NULL,
    time TEXT,
    duration TEXT,
    venue TEXT,
    module TEXT,
    source TEXT DEFAULT 'manual',
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  -- Seed Mock Data
  INSERT OR IGNORE INTO users (id, email, password, name) VALUES (1, 'student@university.edu', '$2a$10$xV.Z8X8X8X8X8X8X8X8X8u', 'Demo Student');
  
  INSERT OR IGNORE INTO courses (id, user_id, code, name, instructor, credits, color) VALUES 
  (1, 1, 'CS101', 'Introduction to Computer Science', 'Dr. Jane Smith', 3, 'Indigo'),
  (2, 1, 'MATH202', 'Advanced Calculus', 'Prof. Alan Turing', 4, 'Rose'),
  (3, 1, 'ENG105', 'Academic Writing', 'Dr. Maya Angelou', 3, 'Emerald');

  INSERT OR IGNORE INTO assignments (id, user_id, course_id, title, description, priority, status, start_date, end_date) VALUES 
  (1, 1, 1, 'Binary Search Implementation', 'Implement a recursive binary search algorithm in Python.', 'HIGH', 'TODO', '2026-03-01', '2026-03-10'),
  (2, 1, 2, 'Calculus Problem Set 4', 'Complete problems 1-15 on integration by parts.', 'MEDIUM', 'IN_PROGRESS', '2026-03-02', '2026-03-15'),
  (3, 1, 3, 'Essay Draft: AI Ethics', 'Write a 500-word draft on the ethical implications of AI.', 'LOW', 'DONE', '2026-02-25', '2026-03-05');

  INSERT OR IGNORE INTO exams (id, user_id, course_id, name, date, room) VALUES 
  (1, 1, 1, 'Midterm Exam', '2026-03-20', 'Hall A'),
  (2, 1, 2, 'Final Exam', '2026-05-15', 'Room 302');

  INSERT OR IGNORE INTO notifications (id, user_id, title, message, is_read) VALUES 
  (1, 1, 'New Assignment', 'A new assignment has been added to CS101.', 0),
  (2, 1, 'Exam Reminder', 'Your Midterm Exam for CS101 is in 10 days.', 0),
  (3, 1, 'Grade Posted', 'Your grade for Problem Set 3 has been posted.', 1);

  INSERT OR IGNORE INTO activities (id, user_id, name, completed, date) VALUES 
  (1, 1, 'Breakfast', 1, CURRENT_DATE),
  (2, 1, 'Workout', 0, CURRENT_DATE),
  (3, 1, 'Reading', 1, CURRENT_DATE),
  (4, 1, 'Morning Routine', 1, CURRENT_DATE);

  INSERT OR IGNORE INTO grades (id, user_id, course_id, assessment_name, grade, percentage) VALUES 
  (1, 1, 1, 'Quiz 1', 3.8, 95),
  (2, 1, 1, 'Homework 1', 4.0, 100),
  (3, 1, 2, 'Midterm', 3.5, 88);
`);

async function startServer() {
  const app = express();
  app.use(cors());
  // Allow larger JSON payloads (e.g., base64 images stored as data URLs).
  app.use(express.json({ limit: "10mb" }));

  // Middleware to verify JWT
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: "Unauthorized" });

    jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
      if (err) return res.status(403).json({ error: "Forbidden" });
      
      // Verify user still exists in DB
      const user = db.prepare("SELECT id, email FROM users WHERE id = ?").get(decoded.id);
      if (!user) {
        return res.status(401).json({ error: "User no longer exists. Please log in again." });
      }
      
      req.user = user;
      next();
    });
  };

  // Auth Routes
  app.post("/api/auth/register", async (req, res) => {
    const { email, password, name } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    try {
      const info = db.prepare("INSERT INTO users (email, password, name, location) VALUES (?, ?, ?, ?)").run(email, hashedPassword, name, "Not set");
      const token = jwt.sign({ id: info.lastInsertRowid, email }, JWT_SECRET);
      res.json({ token, user: { id: info.lastInsertRowid, email, name, location: "Not set" } });
    } catch (e) {
      res.status(400).json({ error: "Email already exists" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (user && await bcrypt.compare(password, user.password)) {
      const token = jwt.sign({ id: user.id, email }, JWT_SECRET);
      res.json({ token, user: { id: user.id, email, name: user.name, location: user.location } });
    } else {
      res.status(400).json({ error: "Invalid credentials" });
    }
  });

  app.patch("/api/user/profile", authenticateToken, (req: any, res) => {
    const { name, location } = req.body;
    db.prepare("UPDATE users SET name = ?, location = ? WHERE id = ?").run(name, location, req.user.id);
    res.json({ success: true, user: { name, location } });
  });

  // Courses
  app.get("/api/courses", authenticateToken, (req: any, res) => {
    const courses = db.prepare("SELECT * FROM courses WHERE user_id = ?").all(req.user.id);
    res.json(courses);
  });

  app.post("/api/courses", authenticateToken, (req: any, res) => {
    try {
      const { code, name, instructor, credits, color } = req.body;
      if (!req.user || !req.user.id) {
        return res.status(401).json({ error: "User session invalid" });
      }
      const info = db.prepare("INSERT INTO courses (user_id, code, name, instructor, credits, color) VALUES (?, ?, ?, ?, ?, ?)").run(req.user.id, code, name, instructor, credits, color);
      res.json({ id: info.lastInsertRowid, ...req.body });
    } catch (error: any) {
      console.error("Error adding course:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.patch("/api/courses/:id", authenticateToken, (req: any, res) => {
    try {
      const { code, name, instructor, credits, color } = req.body;
      db.prepare("UPDATE courses SET code = ?, name = ?, instructor = ?, credits = ?, color = ? WHERE id = ? AND user_id = ?").run(code, name, instructor, credits, color, req.params.id, req.user.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating course:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.delete("/api/courses/:id", authenticateToken, (req: any, res) => {
    try {
      db.prepare("DELETE FROM courses WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting course:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Course Schedule
  app.get("/api/courses/schedule", authenticateToken, (req: any, res) => {
    try {
      const schedule = db.prepare(`
        SELECT cs.*, c.name as course_name, c.color as course_color, c.code as course_code
        FROM course_schedule cs
        JOIN courses c ON cs.course_id = c.id
        WHERE c.user_id = ?
      `).all(req.user.id);
      res.json(schedule);
    } catch (error: any) {
      console.error("Error fetching schedule:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/courses/:id/schedule", authenticateToken, (req: any, res) => {
    try {
      const { day, start_time, end_time, room } = req.body;
      const courseId = req.params.id;
      
      // Verify course belongs to user
      const course = db.prepare("SELECT * FROM courses WHERE id = ? AND user_id = ?").get(courseId, req.user.id);
      if (!course) return res.status(404).json({ error: "Course not found" });

      const info = db.prepare("INSERT INTO course_schedule (course_id, day, start_time, end_time, room) VALUES (?, ?, ?, ?, ?)").run(courseId, day, start_time, end_time, room);
      res.json({ id: info.lastInsertRowid, ...req.body, course_id: courseId });
    } catch (error: any) {
      console.error("Error adding schedule:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/courses/schedule/:id", authenticateToken, (req: any, res) => {
    try {
      // Verify schedule belongs to user's course
      const schedule = db.prepare(`
        SELECT cs.* FROM course_schedule cs
        JOIN courses c ON cs.course_id = c.id
        WHERE cs.id = ? AND c.user_id = ?
      `).get(req.params.id, req.user.id);
      
      if (!schedule) return res.status(404).json({ error: "Schedule entry not found" });

      db.prepare("DELETE FROM course_schedule WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting schedule:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/courses/schedule/:id", authenticateToken, (req: any, res) => {
    try {
      const { day, start_time, end_time, room, course_id } = req.body;
      
      // Verify schedule belongs to user's course
      const schedule = db.prepare(`
        SELECT cs.* FROM course_schedule cs
        JOIN courses c ON cs.course_id = c.id
        WHERE cs.id = ? AND c.user_id = ?
      `).get(req.params.id, req.user.id);
      
      if (!schedule) return res.status(404).json({ error: "Schedule entry not found" });

      db.prepare("UPDATE course_schedule SET day = ?, start_time = ?, end_time = ?, room = ?, course_id = ? WHERE id = ?").run(day, start_time, end_time, room, course_id, req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating schedule:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Assignments
  app.get("/api/assignments", authenticateToken, (req: any, res) => {
    const assignments = db.prepare(`
      SELECT a.*, c.name as course_name, c.color as course_color 
      FROM assignments a 
      LEFT JOIN courses c ON a.course_id = c.id 
      WHERE a.user_id = ?
    `).all(req.user.id);
    res.json(assignments);
  });

  app.post("/api/assignments", authenticateToken, (req: any, res) => {
    try {
      const { course_id, title, description, priority, status, start_date, end_date } = req.body;
      const info = db.prepare("INSERT INTO assignments (user_id, course_id, title, description, priority, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(req.user.id, course_id, title, description, priority, status, start_date, end_date);
      res.json({ id: info.lastInsertRowid, ...req.body });
    } catch (error: any) {
      console.error("Error adding assignment:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.patch("/api/assignments/:id", authenticateToken, (req: any, res) => {
    const { status } = req.body;
    db.prepare("UPDATE assignments SET status = ? WHERE id = ? AND user_id = ?").run(status, req.params.id, req.user.id);
    res.json({ success: true });
  });

  // Exams
  app.get("/api/exams", authenticateToken, (req: any, res) => {
    const exams = db.prepare(`
      SELECT e.*, c.name as course_name, c.color as course_color 
      FROM exams e 
      LEFT JOIN courses c ON e.course_id = c.id 
      WHERE e.user_id = ?
    `).all(req.user.id);
    res.json(exams);
  });

  app.post("/api/exams", authenticateToken, (req: any, res) => {
    try {
      const { course_id, name, date, room } = req.body;
      const info = db.prepare("INSERT INTO exams (user_id, course_id, name, date, room) VALUES (?, ?, ?, ?, ?)").run(req.user.id, course_id, name, date, room);
      res.json({ id: info.lastInsertRowid, ...req.body });
    } catch (error: any) {
      console.error("Error adding exam:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.patch("/api/exams/:id", authenticateToken, (req: any, res) => {
    try {
      const { course_id, name, date, room } = req.body;
      db.prepare("UPDATE exams SET course_id = ?, name = ?, date = ?, room = ? WHERE id = ? AND user_id = ?").run(
        course_id,
        name,
        date,
        room,
        req.params.id,
        req.user.id
      );

      const exam = db.prepare(`
        SELECT e.*, c.name as course_name, c.color as course_color
        FROM exams e
        LEFT JOIN courses c ON e.course_id = c.id
        WHERE e.id = ? AND e.user_id = ?
      `).get(req.params.id, req.user.id);

      if (!exam) return res.status(404).json({ error: "Exam not found" });
      res.json(exam);
    } catch (error: any) {
      console.error("Error updating exam:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.delete("/api/exams/:id", authenticateToken, (req: any, res) => {
    try {
      const exam = db.prepare("SELECT id FROM exams WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id) as any;
      if (!exam) return res.status(404).json({ error: "Exam not found" });

      const tx = db.transaction(() => {
        db.prepare("DELETE FROM exam_notes WHERE exam_id = ?").run(req.params.id);
        db.prepare("DELETE FROM exam_resources WHERE exam_id = ?").run(req.params.id);
        db.prepare("DELETE FROM exams WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
      });
      tx();

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting exam:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.post("/api/exams/:id/complete", authenticateToken, (req: any, res) => {
    try {
      const score = Number(req.body?.score);
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        return res.status(400).json({ error: "Score must be a number between 0 and 100." });
      }

      const exam = db.prepare(`
        SELECT e.*, c.name as course_name
        FROM exams e
        LEFT JOIN courses c ON e.course_id = c.id
        WHERE e.id = ? AND e.user_id = ?
      `).get(req.params.id, req.user.id) as any;

      if (!exam) {
        return res.status(404).json({ error: "Exam not found" });
      }

      const gradeOnFourScale = Math.round((score / 25) * 100) / 100;

      const tx = db.transaction(() => {
        db.prepare(`
          INSERT INTO grades (user_id, course_id, assessment_name, grade, percentage)
          VALUES (?, ?, ?, ?, ?)
        `).run(req.user.id, exam.course_id, exam.name, gradeOnFourScale, score);

        db.prepare("DELETE FROM exam_notes WHERE exam_id = ?").run(req.params.id);
        db.prepare("DELETE FROM exam_resources WHERE exam_id = ?").run(req.params.id);
        db.prepare("DELETE FROM exams WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);

        db.prepare(`
          INSERT INTO notifications (user_id, title, message, is_read)
          VALUES (?, ?, ?, 0)
        `).run(
          req.user.id,
          "Exam saved to grades",
          `${exam.name} was completed with a score of ${score}%.`
        );
      });

      tx();

      res.json({
        success: true,
        message: "Exam saved to grades",
        grade: {
          course_id: exam.course_id,
          assessment_name: exam.name,
          grade: gradeOnFourScale,
          percentage: score,
        },
      });
    } catch (error: any) {
      console.error("Error completing exam:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Exam Notes
  app.get("/api/exams/:id/notes", authenticateToken, (req: any, res) => {
    const notes = db.prepare("SELECT * FROM exam_notes WHERE exam_id = ? ORDER BY created_at DESC").all(req.params.id);
    res.json(notes);
  });

  app.post("/api/exams/:id/notes", authenticateToken, (req: any, res) => {
    const { content } = req.body;
    const info = db.prepare("INSERT INTO exam_notes (exam_id, content) VALUES (?, ?)").run(req.params.id, content);
    res.json({ id: info.lastInsertRowid, content });
  });

  app.patch("/api/exam-notes/:id", authenticateToken, (req: any, res) => {
    const { content } = req.body;
    db.prepare("UPDATE exam_notes SET content = ? WHERE id = ?").run(content, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/exam-notes/:id", authenticateToken, (req: any, res) => {
    db.prepare("DELETE FROM exam_notes WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Exam Resources
  app.get("/api/exams/:id/resources", authenticateToken, (req: any, res) => {
    const resources = db.prepare("SELECT * FROM exam_resources WHERE exam_id = ? ORDER BY created_at DESC").all(req.params.id);
    res.json(resources);
  });

  app.post("/api/exams/:id/resources", authenticateToken, (req: any, res) => {
    const { type, url, name } = req.body;
    const info = db.prepare("INSERT INTO exam_resources (exam_id, type, url, name) VALUES (?, ?, ?, ?)").run(req.params.id, type, url, name);
    res.json({ id: info.lastInsertRowid, type, url, name });
  });

  app.delete("/api/exam-resources/:id", authenticateToken, (req: any, res) => {
    db.prepare("DELETE FROM exam_resources WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Timetable
  const findConflictingTimetableEntry = (userId: number, date: string, time: string, excludedId?: number) => {
    const normalizedTime = String(time ?? "").trim();
    if (!date || !normalizedTime) return null;

    if (excludedId != null) {
      return db.prepare(`
        SELECT id, subject_name, date, time
        FROM timetable_entries
        WHERE user_id = ? AND date = ? AND TRIM(COALESCE(time, '')) = ? AND id != ?
        LIMIT 1
      `).get(userId, date, normalizedTime, excludedId) as any;
    }

    return db.prepare(`
      SELECT id, subject_name, date, time
      FROM timetable_entries
      WHERE user_id = ? AND date = ? AND TRIM(COALESCE(time, '')) = ?
      LIMIT 1
    `).get(userId, date, normalizedTime) as any;
  };

  app.get("/api/timetable", authenticateToken, (req: any, res) => {
    const entries = db.prepare(`
      SELECT *
      FROM timetable_entries
      WHERE user_id = ?
      ORDER BY date ASC,
        CASE time_slot
          WHEN 'Morning' THEN 1
          WHEN 'Afternoon' THEN 2
          WHEN 'Evening' THEN 3
          ELSE 4
        END ASC
    `).all(req.user.id);

    res.json(entries.map((entry: any) => ({
      id: entry.id,
      subjectName: entry.subject_name,
      date: entry.date,
      dayLabel: entry.day_label,
      timeSlot: entry.time_slot,
      time: entry.time ?? "",
      duration: entry.duration ?? "",
      venue: entry.venue ?? "",
      module: entry.module ?? "",
      source: entry.source ?? "manual",
    })));
  });

  app.post("/api/timetable", authenticateToken, (req: any, res) => {
    try {
      const subjectName = String(req.body?.subjectName ?? "").trim();
      const date = String(req.body?.date ?? "").trim();
      const dayLabel = String(req.body?.dayLabel ?? "").trim();
      const timeSlot = String(req.body?.timeSlot ?? "Morning").trim() || "Morning";
      const time = String(req.body?.time ?? "").trim();
      const duration = String(req.body?.duration ?? "").trim();
      const venue = String(req.body?.venue ?? "").trim();
      const module = String(req.body?.module ?? "").trim();
      const source = String(req.body?.source ?? "manual").trim() || "manual";

      if (!subjectName || !date) {
        return res.status(400).json({ error: "Subject name and date are required." });
      }

      const conflictingEntry = findConflictingTimetableEntry(req.user.id, date, time);
      if (conflictingEntry) {
        return res.status(409).json({ error: "This time slot is already booked." });
      }

      const info = db.prepare(`
        INSERT INTO timetable_entries (user_id, subject_name, date, day_label, time_slot, time, duration, venue, module, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, subjectName, date, dayLabel, timeSlot, time, duration, venue, module, source);

      res.json({
        id: info.lastInsertRowid,
        subjectName,
        date,
        dayLabel,
        timeSlot,
        time,
        duration,
        venue,
        module,
        source,
      });
    } catch (error: any) {
      console.error("Error adding timetable entry:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.patch("/api/timetable/:id", authenticateToken, (req: any, res) => {
    try {
      const existing = db.prepare("SELECT * FROM timetable_entries WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id) as any;
      if (!existing) return res.status(404).json({ error: "Timetable entry not found" });

      const subjectName = req.body?.subjectName != null ? String(req.body.subjectName).trim() : existing.subject_name;
      const date = req.body?.date != null ? String(req.body.date).trim() : existing.date;
      const dayLabel = req.body?.dayLabel != null ? String(req.body.dayLabel).trim() : (existing.day_label ?? "");
      const time = req.body?.time != null ? String(req.body.time).trim() : (existing.time ?? "");
      const timeSlot = req.body?.timeSlot != null ? String(req.body.timeSlot).trim() : existing.time_slot;
      const duration = req.body?.duration != null ? String(req.body.duration).trim() : (existing.duration ?? "");
      const venue = req.body?.venue != null ? String(req.body.venue).trim() : (existing.venue ?? "");
      const module = req.body?.module != null ? String(req.body.module).trim() : (existing.module ?? "");
      const source = req.body?.source != null ? String(req.body.source).trim() : (existing.source ?? "manual");

      const conflictingEntry = findConflictingTimetableEntry(req.user.id, date, time, Number(req.params.id));
      if (conflictingEntry) {
        return res.status(409).json({ error: "This time slot is already booked." });
      }

      db.prepare(`
        UPDATE timetable_entries
        SET subject_name = ?, date = ?, day_label = ?, time_slot = ?, time = ?, duration = ?, venue = ?, module = ?, source = ?
        WHERE id = ? AND user_id = ?
      `).run(subjectName, date, dayLabel, timeSlot || "Morning", time, duration, venue, module, source, req.params.id, req.user.id);

      res.json({
        id: Number(req.params.id),
        subjectName,
        date,
        dayLabel,
        timeSlot: timeSlot || "Morning",
        time,
        duration,
        venue,
        module,
        source,
      });
    } catch (error: any) {
      console.error("Error updating timetable entry:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  app.delete("/api/timetable/:id", authenticateToken, (req: any, res) => {
    const existing = db.prepare("SELECT id FROM timetable_entries WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!existing) return res.status(404).json({ error: "Timetable entry not found" });

    db.prepare("DELETE FROM timetable_entries WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.post("/api/timetable/generate", authenticateToken, (req: any, res) => {
    try {
      const exams = db.prepare(`
        SELECT e.*, c.name as course_name
        FROM exams e
        LEFT JOIN courses c ON e.course_id = c.id
        WHERE e.user_id = ?
        ORDER BY e.date ASC
      `).all(req.user.id) as any[];

      const tx = db.transaction(() => {
        db.prepare("DELETE FROM timetable_entries WHERE user_id = ?").run(req.user.id);

        const insert = db.prepare(`
          INSERT INTO timetable_entries (user_id, subject_name, date, day_label, time_slot, time, duration, venue, module, source)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const exam of exams) {
          const date = String(exam.date ?? "");
          let dayLabel = "";
          try {
            dayLabel = new Date(date).toLocaleDateString("en-US", { weekday: "long" });
          } catch {
            dayLabel = "";
          }

          insert.run(
            req.user.id,
            String(exam.course_name || exam.name || "Untitled Exam"),
            date,
            dayLabel,
            "Morning",
            "",
            "",
            String(exam.room ?? ""),
            String(exam.name ?? ""),
            "generated"
          );
        }
      });

      tx();

      const entries = db.prepare(`
        SELECT *
        FROM timetable_entries
        WHERE user_id = ?
        ORDER BY date ASC,
          CASE time_slot
            WHEN 'Morning' THEN 1
            WHEN 'Afternoon' THEN 2
            WHEN 'Evening' THEN 3
            ELSE 4
          END ASC
      `).all(req.user.id);

      res.json(entries.map((entry: any) => ({
        id: entry.id,
        subjectName: entry.subject_name,
        date: entry.date,
        dayLabel: entry.day_label,
        timeSlot: entry.time_slot,
        time: entry.time ?? "",
        duration: entry.duration ?? "",
        venue: entry.venue ?? "",
        module: entry.module ?? "",
        source: entry.source ?? "manual",
      })));
    } catch (error: any) {
      console.error("Error generating timetable:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Notifications
  app.get("/api/notifications", authenticateToken, (req: any, res) => {
    const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY timestamp DESC").all(req.user.id);
    res.json(notifications);
  });

  app.patch("/api/notifications/:id", authenticateToken, (req: any, res) => {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.post("/api/notifications/read-all", authenticateToken, (req: any, res) => {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(req.user.id);
    res.json({ success: true });
  });

  // Grades
  app.get("/api/grades", authenticateToken, (req: any, res) => {
    const grades = db.prepare(`
      SELECT g.*, c.name as course_name, c.credits as course_credits
      FROM grades g
      JOIN courses c ON g.course_id = c.id
      WHERE g.user_id = ?
    `).all(req.user.id);
    res.json(grades);
  });

  // Activities
  app.get("/api/activities", authenticateToken, (req: any, res) => {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const activities = db.prepare("SELECT * FROM activities WHERE user_id = ? AND date = ?").all(req.user.id, date);
    res.json(activities);
  });

  app.post("/api/activities/toggle/:id", authenticateToken, (req: any, res) => {
    db.prepare("UPDATE activities SET completed = 1 - completed WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.post("/api/activities", authenticateToken, (req: any, res) => {
    try {
      const { name, date } = req.body;
      const info = db.prepare("INSERT INTO activities (user_id, name, date, completed) VALUES (?, ?, ?, 0)").run(req.user.id, name, date);
      res.json({ id: info.lastInsertRowid, name, date, completed: 0 });
    } catch (error: any) {
      console.error("Error adding activity:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Notes
  app.get("/api/notes", authenticateToken, (req: any, res) => {
    const date = req.query.date as string | undefined;
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;

    if (typeof date === "string" && date.length > 0) {
      const notes = db.prepare("SELECT * FROM notes WHERE user_id = ? AND date = ?").all(req.user.id, date);
      res.json(notes);
      return;
    }

    if (typeof from === "string" && from.length > 0 && typeof to === "string" && to.length > 0) {
      const notes = db
        .prepare("SELECT * FROM notes WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC")
        .all(req.user.id, from, to);
      res.json(notes);
      return;
    }

    res.json([]);
  });

  app.post("/api/notes", authenticateToken, (req: any, res) => {
    const { date, content } = req.body;
    const existing = db.prepare("SELECT id FROM notes WHERE user_id = ? AND date = ?").get(req.user.id, date);
    if (existing) {
      db.prepare("UPDATE notes SET content = ? WHERE id = ?").run(content, (existing as any).id);
    } else {
      db.prepare("INSERT INTO notes (user_id, date, content) VALUES (?, ?, ?)").run(req.user.id, date, content);
    }
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
