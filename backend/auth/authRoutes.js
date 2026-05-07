const express = require("express");
const jwt = require("jsonwebtoken");
const { GetCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");
const docClient = require("./dynamodbClient");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing in .env");
      return res.status(500).json({ message: "Server configuration error" });
    }

    const result = await docClient.send(
      new GetCommand({
        TableName: "login",
        Key: { email },
      }),
    );

    const user = result.Item;

    if (!user || user.password !== password) {
      return res
        .status(401)
        .json({ message: "email or password is incorrect" });
    }

    const token = jwt.sign(
      { email: user.email, user_name: user.user_name },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );

    return res.json({
      message: "Login successful",
      token,
      email: user.email,
      user_name: user.user_name,
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const { email, user_name, password } = req.body;

    const result = await docClient.send(
      new GetCommand({
        TableName: "login",
        Key: { email },
      }),
    );

    if (result.Item) {
      return res.status(409).json({ message: "The email already exists" });
    }

    await docClient.send(
      new PutCommand({
        TableName: "login",
        Item: {
          email,
          user_name,
          password,
          subscriptions: [],
        },
      }),
    );

    return res.status(201).json({ message: "Registration successful" });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
