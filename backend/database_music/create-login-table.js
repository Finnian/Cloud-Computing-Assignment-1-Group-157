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
    {
      email: "kiran@gmail.com",
      user_name: "Venkat",
      password: "pass1",
      subscriptions: [],
    },
    {
      email: "winnie@gmail.com",
      user_name: "Lewis",
      password: "pass2",
      subscriptions: [],
    },
    {
      email: "finnian@gmail.com",
      user_name: "Finnian O'Connor",
      password: "pass3",
      subscriptions: [],
    },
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
