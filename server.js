require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(express.json());
app.use(cors());

app.use(express.static(path.join(__dirname, "public")));

const MONGODB_URI = process.env.MONGODB_URI;

mongoose.set("bufferCommands", false);

const User = require("./models/User");
const PlayedGame = require("./models/PlayedGame");

app.post("/api/signup", async (req, res) => {
  try {
    const { name, username, password } = req.body;

    const exists = await User.findOne({ username });

    if (exists) {
      return res.json({ error: "Username already exists" });
    }

    const hashed = await bcrypt.hash(password, 10);

    await User.create({
      name,
      username,
      password: hashed
    });

    res.json({ message: "Signup successful" });

  } catch (err) {
    console.error("Signup error:", err);

    res.status(500).json({
      error: "Signup failed. Please check server console."
    });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username });

    if (!user) {
      return res.json({ error: "User not found" });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.json({ error: "Incorrect password" });
    }

    res.json({
      message: "Login success",
      name: user.name
    });

  } catch (err) {
    console.error("Login error:", err);

    res.status(500).json({
      error: "Login failed. Please check server console."
    });
  }
});

app.post("/api/save-play", async (req, res) => {
  try {
    const { username, gameName, score, percentage } = req.body;

    if (!username || !gameName) {
      return res.status(400).json({
        error: "Username and game name are required"
      });
    }

    await PlayedGame.create({
      username,
      gameName,
      score: Number(score) || 0,
      percentage: Number(percentage) || 0,
      date: new Date()
    });

    res.json({ message: "Game saved" });

  } catch (err) {
    console.error("Save play error:", err);

    res.status(500).json({
      error: "Game result was not saved"
    });
  }
});

app.get("/api/leaderboard/:gameName", async (req, res) => {
  try {
    const { gameName } = req.params;

    const leaderboard = await PlayedGame.aggregate([
      { $match: { gameName } },
      { $sort: { score: -1, percentage: -1, date: 1 } },
      {
        $group: {
          _id: "$username",
          username: { $first: "$username" },
          score: { $first: "$score" },
          percentage: { $first: "$percentage" },
          date: { $first: "$date" }
        }
      },
      { $sort: { score: -1, percentage: -1, date: 1 } },
      { $limit: 25 }
    ]);

    res.json({
      gameName,
      leaderboard: leaderboard.map((entry, index) => ({
        rank: index + 1,
        username: entry.username,
        score: entry.score || 0,
        percentage: entry.percentage || 0,
        date: entry.date
      }))
    });

  } catch (err) {
    console.error("Leaderboard error:", err);

    res.status(500).json({
      error: "Leaderboard was not loaded"
    });
  }
});

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 15000
    });

    console.log("MongoDB Atlas Connected");

    app.listen(5000, () => {
      console.log("Server running at http://localhost:5000");
    });

  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  }
}

startServer();
