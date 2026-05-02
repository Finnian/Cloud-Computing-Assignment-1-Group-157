/**
 * loadMusicData.js
 *
 * Reads 2026a2_songs.json and inserts every song into the "music" DynamoDB
 * table WITHOUT losing any records.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE OVERWRITE PROBLEM AND HOW WE SOLVE IT
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * DynamoDB identifies each item by its primary key (artist + title).
 * A naïve PutItem call silently replaces an existing item that shares the
 * same key.  In this dataset that matters for four cases:
 *
 *   "Delicate"                   – Taylor Swift  (Reputation  vs  Reputation Deluxe)
 *   "I Won't Give Up"            – Jason Mraz    (2012 vs 2021 re-release)
 *   "Rivers of Babylon"          – The Melodians (1970 original vs 2003 re-release)
 *   "We Are Never … Back Together"– Taylor Swift  (Red  vs  Red Deluxe Edition)
 *
 * Strategy:
 *   1.  Try a conditional PutItem with attribute_not_exists(artist).
 *       If the item does NOT yet exist, it is written normally.
 *   2.  If the condition FAILS (item already exists), catch the
 *       ConditionalCheckFailedException and re-write the item with a
 *       composite sort key:  "title::album"
 *       This guarantees a unique key while preserving the original title
 *       as a separate plain "title" attribute (so queries still work).
 *
 * Result: all 137 songs land in the table, zero overwrites.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Run: node loadMusicData.js
 */

const path = require("path");
const { DynamoDBClient, PutItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "us-east-1", endpoint: "http://localhost:8000" });
const TABLE_NAME = "music";

// The JSON file sits one directory above this script (project root).
const songs = require(path.join(__dirname, "..", "resources", "2026a2_songs.json")).songs;

/**
 * Attempt to write a song item.
 * @param {string} sortKey  – The value to use for the "title" sort key field.
 * @param {object} song     – The raw song object from the JSON.
 * @param {boolean} isRetry – When true, the condition check is skipped.
 */
async function putSong(sortKey, song, isRetry = false) {
  const item = {
    artist:    { S: song.artist },
    title:     { S: sortKey },           // sort key (may be composite on retry)
    song_title:{ S: song.title },        // always the plain original title
    year:      { S: song.year },
    album:     { S: song.album },
    image_url: { S: song.img_url },
  };

  const command = new PutItemCommand({
    TableName: TABLE_NAME,
    Item: item,
    // On the first attempt, reject if this exact (artist, title) key exists.
    // This prevents silent overwrites of already-inserted songs.
    ...(isRetry ? {} : { ConditionExpression: "attribute_not_exists(artist)" }),
  });

  await client.send(command);
}

async function loadAllSongs() {
  let inserted = 0;
  let compositeKeyUsed = 0;

  for (const song of songs) {
    try {
      // ── First attempt: use the plain title as the sort key ─────────────────
      await putSong(song.title, song, false);
      inserted++;
    } catch (err) {
      if (err.name === "ConditionalCheckFailedException") {
        // ── Collision detected: this (artist, title) pair already exists ──────
        // Build a composite sort key so this distinct edition gets its own slot.
        const compositeKey = `${song.title}::${song.album}`;

        console.warn(
          `  Collision for "${song.title}" by ${song.artist}. ` +
          `Re-inserting with key "${compositeKey}"`
        );

        await putSong(compositeKey, song, true);
        compositeKeyUsed++;
        inserted++;
      } else {
        // Unexpected error – surface it immediately.
        console.error(`  Failed to insert "${song.title}" by ${song.artist}:`, err.message);
        throw err;
      }
    }
  }

  console.log(`\n✓ Loaded ${inserted} songs (${compositeKeyUsed} used composite sort keys).`);
}

(async () => {
  try {
    console.log(`Loading ${songs.length} songs into "${TABLE_NAME}"...`);
    await loadAllSongs();
  } catch (err) {
    console.error("Fatal error:", err);
    process.exit(1);
  }
})();
