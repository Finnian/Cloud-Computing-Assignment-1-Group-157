/**
 * createLoginTable.js
 *
 * Creates the "login" table in DynamoDB and populates it with 10 seed users.
 *
 * Key schema decision:
 *   - Partition key: email  (String) — each email is globally unique, so it
 *     makes a natural partition key. There is no meaningful sort key for a
 *     flat user record, so we use a simple key (PK only).
 *
 * Run: node createLoginTable.js
 */

const { DynamoDBClient, CreateTableCommand, PutItemCommand } = require("@aws-sdk/client-dynamodb");

// ---------------------------------------------------------------------------
// Configuration – adjust region to match your AWS Academy lab
// ---------------------------------------------------------------------------
const client = new DynamoDBClient({ region: "us-east-1" });

const TABLE_NAME = "login";

// The 10 seed users described in the assignment spec.
// Replace the "s3######" prefix with your actual RMIT student ID digits.
// NOTE: Plain-text passwords are only acceptable here because this is a
//       toy assignment. Never do this in a real application.
const SEED_USERS = [
  { email: "s3123450@student.rmit.edu.au", user_name: "WinnieLewis0", password: "012345" },
  { email: "s3123451@student.rmit.edu.au", user_name: "WinnieLewis1", password: "123456" },
  { email: "s3123452@student.rmit.edu.au", user_name: "WinnieLewis2", password: "234567" },
  { email: "s3123453@student.rmit.edu.au", user_name: "WinnieLewis3", password: "345678" },
  { email: "s3123454@student.rmit.edu.au", user_name: "WinnieLewis4", password: "456789" },
  { email: "s3123455@student.rmit.edu.au", user_name: "WinnieLewis5", password: "567890" },
  { email: "s3123456@student.rmit.edu.au", user_name: "WinnieLewis6", password: "678901" },
  { email: "s3123457@student.rmit.edu.au", user_name: "WinnieLewis7", password: "789012" },
  { email: "s3123458@student.rmit.edu.au", user_name: "WinnieLewis8", password: "890123" },
  { email: "s3123459@student.rmit.edu.au", user_name: "WinnieLewis9", password: "901234" },
];

// ---------------------------------------------------------------------------
// Step 1 – Create the table
// ---------------------------------------------------------------------------
async function createTable() {
  const command = new CreateTableCommand({
    TableName: TABLE_NAME,
    // The table uses a simple key: only a partition key (no sort key needed).
    AttributeDefinitions: [{ AttributeName: "email", AttributeType: "S" }],
    KeySchema: [{ AttributeName: "email", KeyType: "HASH" }],
    // PAY_PER_REQUEST is simplest for a toy app – no capacity planning needed.
    BillingMode: "PAY_PER_REQUEST",
  });

  try {
    const response = await client.send(command);
    console.log(`Table "${TABLE_NAME}" created:`, response.TableDescription.TableStatus);
  } catch (err) {
    // If we accidentally run the script twice, just warn and keep going.
    if (err.name === "ResourceInUseException") {
      console.warn(`Table "${TABLE_NAME}" already exists – skipping creation.`);
    } else {
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// Step 2 – Wait until the table is ACTIVE
// ---------------------------------------------------------------------------
async function waitForTable() {
  const { DynamoDBClient, DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
  const describeClient = new DynamoDBClient({ region: "us-east-1" });

  console.log("Waiting for table to become ACTIVE...");
  let status = "";
  while (status !== "ACTIVE") {
    const result = await describeClient.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    status = result.Table.TableStatus;
    if (status !== "ACTIVE") await new Promise((r) => setTimeout(r, 2000));
  }
  console.log("Table is ACTIVE.");
}

// ---------------------------------------------------------------------------
// Step 3 – Insert each seed user
// ---------------------------------------------------------------------------
async function populateUsers() {
  for (const user of SEED_USERS) {
    const command = new PutItemCommand({
      TableName: TABLE_NAME,
      // DynamoDB requires every attribute to be wrapped with its type letter:
      //   S = String, N = Number, B = Binary
      Item: {
        email:     { S: user.email },
        user_name: { S: user.user_name },
        password:  { S: user.password },
      },
    });

    await client.send(command);
    console.log(`  Inserted: ${user.email}`);
  }
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------
(async () => {
  try {
    await createTable();
    await waitForTable();
    console.log("\nPopulating users...");
    await populateUsers();
    console.log("\n✓ Login table ready with 10 seed users.");
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
})();
