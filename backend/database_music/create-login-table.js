const path = require("path");
const {
  DynamoDBClient,
  CreateTableCommand,
  DescribeTableCommand,
} = require("@aws-sdk/client-dynamodb");

const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const client = new DynamoDBClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const docClient = DynamoDBDocumentClient.from(client);

// 🔹 Create Table
async function createLoginTable() {
  try {
    await client.send(
      new CreateTableCommand({
        TableName: "login",

        AttributeDefinitions: [
          { AttributeName: "email", AttributeType: "S" }, // ✅ PK
        ],

        KeySchema: [
          { AttributeName: "email", KeyType: "HASH" }, // ✅ PK
        ],

        BillingMode: "PAY_PER_REQUEST",
      }),
    );

    console.log("login table creation started");
  } catch (error) {
    if (error.name === "ResourceInUseException") {
      console.log("login table already exists");
    } else {
      throw error;
    }
  }
}

// 🔹 Wait for table to become ACTIVE
async function waitForLoginTableActive() {
  while (true) {
    const result = await client.send(
      new DescribeTableCommand({ TableName: "login" }),
    );

    const status = result.Table.TableStatus;
    console.log(`login table status: ${status}`);

    if (status === "ACTIVE") break;

    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

// 🔹 Insert Users
async function insertUsers() {
  const users = [
    { email: "s3123450@student.rmit.edu.au", user_name: "WinnieLewis0", password: "012345", subscriptions: [] },
    { email: "s3123451@student.rmit.edu.au", user_name: "WinnieLewis1", password: "123456", subscriptions: [] },
    { email: "s3123452@student.rmit.edu.au", user_name: "WinnieLewis2", password: "234567", subscriptions: [] },
    { email: "s3123453@student.rmit.edu.au", user_name: "WinnieLewis3", password: "345678", subscriptions: [] },
    { email: "s3123454@student.rmit.edu.au", user_name: "WinnieLewis4", password: "456789", subscriptions: [] },
    { email: "s3123455@student.rmit.edu.au", user_name: "WinnieLewis5", password: "567890", subscriptions: [] },
    { email: "s3123456@student.rmit.edu.au", user_name: "WinnieLewis6", password: "678901", subscriptions: [] },
    { email: "s3123457@student.rmit.edu.au", user_name: "WinnieLewis7", password: "789012", subscriptions: [] },
    { email: "s3123458@student.rmit.edu.au", user_name: "WinnieLewis8", password: "890123", subscriptions: [] },
    { email: "s3123459@student.rmit.edu.au", user_name: "WinnieLewis9", password: "901234", subscriptions: [] },
  ];

  for (const user of users) {
    await docClient.send(
      new PutCommand({
        TableName: "login",
        Item: user,
      }),
    );
  }

  console.log("login users inserted successfully");
}

// 🔹 Main Function
async function main() {
  await createLoginTable();
  await waitForLoginTableActive();
  await insertUsers();
}

// 🔹 Run Script
if (require.main === module) {
  main().catch((error) => {
    console.error("create-login-table failed:", error);
  });
}

module.exports = { main };
