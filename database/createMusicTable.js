/**
 * createMusicTable.js
 *
 * Creates the "music" DynamoDB table with a carefully designed key schema,
 * a Global Secondary Index (GSI), and a Local Secondary Index (LSI).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * KEY SCHEMA RATIONALE (read this before touching anything)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Dataset cardinality analysis (from 2026a2_songs.json):
 *   - 137 total songs
 *   - 71 unique artists
 *   - Multiple songs share the SAME title  (e.g. "Bad Blood" – Taylor Swift
 *     AND Kendrick Lamar).
 *   - The SAME artist can have two songs with the SAME title on DIFFERENT
 *     albums  (e.g. "Delicate" – Taylor Swift on "Reputation" and
 *     "Reputation (Deluxe)").
 *   - The combination (artist + title + album) is ALWAYS unique in the dataset.
 *
 * Chosen key:
 *   Partition key (HASH): artist  (String)
 *   Sort key      (RANGE): title  (String)
 *
 *   Wait – but artist+title is NOT unique (see "Delicate" example above)!
 *   For those edge cases we use a CONDITION expression on PutItem so the
 *   import script (loadMusicData.js) detects the clash and appends the album
 *   name to the sort key, making it unique:
 *     e.g.  sort key becomes "Delicate::Reputation (Deluxe)"
 *
 *   This keeps artist as the HASH key (ideal for queries like
 *   "all songs by Jimmy Buffett") while the sort key enables range queries
 *   (all songs by Taylor Swift alphabetically, or starting with "D").
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * INDEXES
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  GSI – "title-artist-index"
 *    PK: title, SK: artist
 *    Purpose: look up a song by title regardless of artist.
 *    Example query: "find all versions of 'Bad Blood'" → Query on GSI.
 *    This cannot be an LSI because the PK differs from the table PK (artist).
 *
 *  LSI – "artist-year-index"
 *    PK: artist  (must be same as table PK for an LSI)
 *    SK: year
 *    Purpose: "find all songs by Jimmy Buffett released in 1974" – this is
 *    the exact demo query mentioned in the spec. We Query the LSI with
 *    artist = "Jimmy Buffett" AND year = "1974".
 *    An LSI is appropriate here because we always know the artist when
 *    filtering by year.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Run: node createMusicTable.js
 */

const { DynamoDBClient, CreateTableCommand, DescribeTableCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "us-east-1", endpoint: "http://localhost:8000" });
const TABLE_NAME = "music";

async function createMusicTable() {
  const command = new CreateTableCommand({
    TableName: TABLE_NAME,

    // Every attribute that appears in ANY key (table or index) must be declared here.
    AttributeDefinitions: [
      { AttributeName: "artist", AttributeType: "S" }, // Table PK + LSI PK
      { AttributeName: "title",  AttributeType: "S" }, // Table SK + GSI PK
      { AttributeName: "year",   AttributeType: "S" }, // LSI SK  (stored as String to match JSON)
    ],

    KeySchema: [
      { AttributeName: "artist", KeyType: "HASH"  }, // Partition key
      { AttributeName: "title",  KeyType: "RANGE" }, // Sort key
    ],

    // ── Global Secondary Index ───────────────────────────────────────────────
    GlobalSecondaryIndexes: [
      {
        IndexName: "title-artist-index",
        KeySchema: [
          { AttributeName: "title",  KeyType: "HASH"  },
          { AttributeName: "artist", KeyType: "RANGE" },
        ],
        // ALL projects every attribute so the backend never needs a second
        // read to display full song info.
        Projection: { ProjectionType: "ALL" },
      },
    ],

    // ── Local Secondary Index ────────────────────────────────────────────────
    LocalSecondaryIndexes: [
      {
        IndexName: "artist-year-index",
        KeySchema: [
          { AttributeName: "artist", KeyType: "HASH"  }, // Same PK as table
          { AttributeName: "year",   KeyType: "RANGE" }, // Different SK
        ],
        Projection: { ProjectionType: "ALL" },
      },
    ],

    BillingMode: "PAY_PER_REQUEST",
  });

  try {
    const response = await client.send(command);
    console.log(`Table "${TABLE_NAME}" created:`, response.TableDescription.TableStatus);
  } catch (err) {
    if (err.name === "ResourceInUseException") {
      console.warn(`Table "${TABLE_NAME}" already exists – skipping creation.`);
      return;
    }
    throw err;
  }
}

async function waitForActive() {
  console.log("Waiting for table to become ACTIVE...");
  let status = "";
  while (status !== "ACTIVE") {
    const result = await client.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    status = result.Table.TableStatus;
    if (status !== "ACTIVE") await new Promise((r) => setTimeout(r, 2000));
  }
  console.log("Table is ACTIVE.");
}

(async () => {
  try {
    await createMusicTable();
    await waitForActive();
    console.log("\n✓ Music table is ready.");
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
})();
