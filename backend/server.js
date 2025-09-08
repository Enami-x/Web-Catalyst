// server.js

// Import all necessary Node.js modules
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- IN-MEMORY MOCK DATABASE ---
// This array will act as a temporary database for users.
// Data will be lost when the server restarts.
const users = [];

// --- ENVIRONMENT VARIABLES ---
// For simplicity, we'll hardcode these instead of using a .env file.
const JWT_SECRET = "my-super-secret-key-for-auth";
const GEMINI_API_KEY = "your-gemini-api-key";

// --- INITIALIZE APP AND MIDDLEWARE ---
const app = express();
app.use(cors());
app.use(bodyParser.json());

// --- GEMINI AI CLIENT ---
// Use your Gemini API key to initialize the AI model.
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// --- AUTHENTICATION ROUTES (Track 1) ---
// Handles user signup.
app.post("/api/auth/signup", async (req, res) => {
  const { name, email, password, role } = req.body;
  
  if (!['student', 'teacher'].includes(role)) {
    return res.status(400).json({ msg: 'Invalid role' });
  }
  
  const existingUser = users.find(u => u.email === email);
  if (existingUser) {
    return res.status(400).json({ msg: 'Email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = { id: users.length + 1, name, email, passwordHash, role };
  users.push(newUser);

  const token = jwt.sign({ id: newUser.id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id: newUser.id, name: newUser.name, role: newUser.role } });
});

// Handles user login.
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  const user = users.find(u => u.email === email);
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

// --- AI ROUTE (Track 3) ---
// Handles student's doubt assistant questions.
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
    console.error("❌ Gemini API Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// --- SERVER START ---
const PORT = 5000;
app.listen(PORT, () => {
  console.log("✅ Simplified server running on http://localhost:5000");
});