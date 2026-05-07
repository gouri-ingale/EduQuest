const mongoose = require("mongoose");

const PlayedGameSchema = new mongoose.Schema({
  username: String,
  gameName: String,
  score: Number,
  percentage: Number,
  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model("PlayedGame", PlayedGameSchema);
