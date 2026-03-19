const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const compression = require("compression");

const eventRoutes = require("./routes/eventRoutes");
const registrationRoutes = require("./routes/registrationRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(compression());
app.use(cors({
  origin: ["http://localhost:4200", "http://localhost:4201"],
  methods: ["GET", "POST", "DELETE", "PUT"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());

mongoose.connect("mongodb://127.0.0.1:27017/eventhub", {
  serverSelectionTimeoutMS: 10000,
  bufferCommands: false,
  maxPoolSize: 10
})
  .then(() => {
    console.log("MongoDB Connected");
    app.listen(5000, () => console.log("Server running on port 5000"));
  })
  .catch(err => {
    console.error("MongoDB Error:", err);
    process.exit(1);
  });

app.use("/events", eventRoutes);
app.use("/register", registrationRoutes);
app.use("/auth", authRoutes);

// Health check with DB ping
app.get("/health", async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    res.status(500).json({ status: "error", db: "disconnected" });
  }
});
