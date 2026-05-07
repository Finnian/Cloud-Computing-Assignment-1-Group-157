const express = require("express");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./auth/authRoutes");
const musicRoutes = require("./auth/musicRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/music", musicRoutes);

app.get("/", (req, res) => {
  res.send("Backend running");
});

const PORT = process.env.PORT || 80;

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
