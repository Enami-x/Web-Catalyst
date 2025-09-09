const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');

// Load environment variables from .env file
require('dotenv').config();

// --- PERSISTENT MOCK DATABASE ---
const DB_FILE = 'db.json';
let db = { users: [], materials: [], assignments: [], submissions: [] };

const loadData = () => {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    db = JSON.parse(data);
    console.log('Database loaded from file.');
  } catch (err) {
    console.error('Error loading database, starting with empty data.');
    saveData();
  }
};

const saveData = () => {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
    console.log('Database saved to file.');
  } catch (err) {
    console.error('Error saving database:', err);
  }
};

// --- ENVIRONMENT VARIABLES ---
const JWT_SECRET = process.env.JWT_SECRET;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// --- INITIALIZE APP AND MIDDLEWARE ---
const app = express();
app.use(cors());
app.use(bodyParser.json());

// --- GEMINI AI CLIENT ---
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

loadData();

// --- AUTHENTICATION ROUTES (for demo only) ---
app.post("/api/auth/signup", async (req, res) => {
  const { name, email, password, role } = req.body;
  
  if (!['student', 'teacher'].includes(role)) {
    return res.status(400).json({ msg: 'Invalid role' });
  }
  
  const existingUser = db.users.find(u => u.email === email);
  if (existingUser) {
    return res.status(400).json({ msg: 'Email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = { id: db.users.length + 1, name, email, passwordHash, role };
  db.users.push(newUser);
  saveData();

  const token = jwt.sign({ id: newUser.id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id: newUser.id, name: newUser.name, role: newUser.role } });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  const user = db.users.find(u => u.email === email);
  if (!user) {
    return res.status(400).json({ msg: 'Invalid credentials' });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(400).json({ msg: 'Invalid credentials' });
  }

  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});

// --- TEACHER & STUDENT FEATURES (unsecured) ---

// Create a new material
app.post("/api/materials", async (req, res) => {
  const { title, description, type, content, fileName, uploadedBy } = req.body;
  const newMaterial = {
    id: db.materials.length + 1,
    title,
    description,
    type,
    content: fileName || content,
    uploadedBy: uploadedBy || 'Anonymous',
    createdAt: new Date(),
    isPublished: true
  };
  db.materials.push(newMaterial);
  saveData();
  res.status(201).json(newMaterial);
});

// Create a new quiz
app.post("/api/assignments", async (req, res) => {
  const { title, description, questions, createdBy } = req.body;
  const newAssignment = {
    id: db.assignments.length + 1,
    title,
    description,
    questions,
    createdBy: createdBy || 'Anonymous',
    createdAt: new Date()
  };
  db.assignments.push(newAssignment);
  saveData();
  res.status(201).json(newAssignment);
});

// Get all materials
app.get("/api/materials", (req, res) => {
  res.json(db.materials);
});

// Get all assignments
app.get("/api/assignments", (req, res) => {
  res.json(db.assignments);
});

app.post("/api/assignments/:id/submit", async (req, res) => {
  const { answers, studentId } = req.body;
  const assignment = db.assignments.find(a => a.id === parseInt(req.params.id));
  if (!assignment) {
    return res.status(404).json({ msg: 'Assignment not found' });
  }
  let score = 0;
  assignment.questions.forEach((q, index) => {
    if (q.answer && q.answer.toLowerCase() === answers[index].toLowerCase()) {
      score++;
    }
  });
  const newSubmission = {
    id: db.submissions.length + 1,
    assignmentId: assignment.id,
    studentId: studentId || 0,
    answers,
    score,
    totalQuestions: assignment.questions.length,
    submittedAt: new Date()
  };
  db.submissions.push(newSubmission);
  saveData();
  res.status(201).json(newSubmission);
});

app.get("/api/assignments/:id/submissions", (req, res) => {
  const assignmentSubmissions = db.submissions.filter(s => s.assignmentId === parseInt(req.params.id));
  res.json(assignmentSubmissions);
});

// --- AI ROUTE ---
app.post("/api/ask", async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ error: "Question is required" });
    }
    const result = await model.generateContent(question);
    const response = result.response.text();
    res.json({ answer: response });
  } catch (error) {
    console.error("❌ Gemini AI Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/quiz-gen", async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic) {
      return res.status(400).json({ error: "Topic is required" });
    }
    const prompt = `Generate a 3-question multiple-choice quiz on the topic "${topic}". Provide a JSON array with objects containing "question", "options" (an array of strings), and "answer" (the correct option string).`;
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    let quizQuestions;
    try {
      quizQuestions = JSON.parse(responseText.match(/\[.*\]/s)[0]);
    } catch (e) {
      return res.status(500).json({ error: "Could not parse AI response." });
    }
    res.json({ quiz: quizQuestions });
  } catch (error) {
    console.error("❌ Gemini AI Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// --- SERVER START ---
const PORT = 5000;
app.listen(PORT, () => {
  console.log("✅ Simplified server with persistent data is running on http://localhost:5000");
});