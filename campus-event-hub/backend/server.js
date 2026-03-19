require('dotenv').config();

const express = require("express"); 
const mongoose = require("mongoose"); 
const cors = require("cors"); 
const compression = require("compression");
const rateLimit = require("express-rate-limit");

const eventRoutes = require("./routes/eventRoutes"); 
const registrationRoutes = require("./routes/registrationRoutes"); 
const authRoutes = require("./routes/authRoutes"); 

const app = express();

// Middleware
app.use(compression()); 

app.use(cors({ 
  origin: [
    "http://localhost:4200", 
    "http://localhost:4201",
    process.env.FRONTEND_URL
  ].filter(Boolean), 
  methods: ["GET", "POST", "DELETE", "PUT"], 
  allowedHeaders: ["Content-Type", "Authorization"] 
}));

app.use(express.json());

// Rate limiting — 100 req/min per IP globally, stricter on auth
const globalLimiter = rateLimit({ windowMs: 60_000, max: 100, standardHeaders: true, legacyHeaders: false });
const authLimiter  = rateLimit({ windowMs: 60_000, max: 20,  standardHeaders: true, legacyHeaders: false });
app.use(globalLimiter);
app.use("/auth", authLimiter);

// Routes
app.use("/events", eventRoutes);
app.use("/register", registrationRoutes);
app.use("/auth", authRoutes);

// Health check
app.get("/health", async (_req, res) => { 
  try { 
    await mongoose.connection.db.admin().ping(); 
    res.json({ status: "ok", db: "connected" }); 
  } catch (err) {
    res.status(500).json({ status: "error", db: "disconnected" }); 
  } 
});

// Connect DB + Start Server
mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/eventhub", {
  serverSelectionTimeoutMS: 10000,
  bufferCommands: false,
  maxPoolSize: 10
})
.then(() => {
  console.log("✅ MongoDB Connected");

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });

})
.catch(err => {
  console.error("❌ MongoDB Error:", err);
  process.exit(1);
});