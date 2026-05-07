const express = require("express");
const {
  GetCommand,
  UpdateCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");

const { S3Client, HeadObjectCommand } = require("@aws-sdk/client-s3");
const docClient = require("./dynamodbClient");

const router = express.Router();

const LOGIN_TABLE = "login";
const MUSIC_TABLE = "music";

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function buildImageUrl(key) {
  if (!key || !process.env.S3_BUCKET_NAME || !process.env.AWS_REGION) {
    return "";
  }

  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}

async function imageObjectExists(key) {
  if (!key || !process.env.S3_BUCKET_NAME) {
    return false;
  }

  try {
    await s3Client.send(
      new HeadObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
      }),
    );

    return true;
  } catch {
    return false;
  }
}

async function formatSong(song) {
  const imageAvailable = await imageObjectExists(song.artist_image_key);

  return {
    title: song.title,
    album: song.album,
    artist: song.artist,
    year: song.year,
    artist_image_key: song.artist_image_key,
    image_url: imageAvailable ? buildImageUrl(song.artist_image_key) : "",
    image_available: imageAvailable,
  };
}

function addFilter(filters, names, values, attrName, attrKey, value) {
  if (!value) return;

  names[`#${attrKey}`] = attrName;
  values[`:${attrKey}`] = attrKey === "year" ? Number(value) : normalize(value);
  filters.push(`#${attrKey} = :${attrKey}`);
}

async function queryMusic({ title, album, artist, year }) {
  const titleKey = normalize(title);
  const albumKey = normalize(album);
  const artistKey = normalize(artist);

  const names = {};
  const values = {};
  const filters = [];

  const params = {
    TableName: MUSIC_TABLE,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  };

  if (titleKey) {
    names["#title_key"] = "title_key";
    values[":title_key"] = titleKey;

    if (albumKey && !artistKey && !year) {
      params.IndexName = "TitleAlbumIndex";

      names["#album_key"] = "album_key";
      values[":album_key"] = albumKey;

      params.KeyConditionExpression =
        "#title_key = :title_key AND begins_with(#album_key, :album_key)";
    } else if (year) {
      names["#year"] = "year";
      values[":year"] = Number(year);

      params.KeyConditionExpression =
        "#title_key = :title_key AND #year >= :year";

      addFilter(filters, names, values, "album_key", "album_key", album);
      addFilter(filters, names, values, "artist_key", "artist_key", artist);
    } else {
      params.KeyConditionExpression = "#title_key = :title_key";

      addFilter(filters, names, values, "album_key", "album_key", album);
      addFilter(filters, names, values, "artist_key", "artist_key", artist);
    }
  } else if (artistKey) {
    params.IndexName = "ArtistIndex";

    names["#artist_key"] = "artist_key";
    values[":artist_key"] = artistKey;

    params.KeyConditionExpression = "#artist_key = :artist_key";

    addFilter(filters, names, values, "album_key", "album_key", album);
    addFilter(filters, names, values, "year", "year", year);
  } else if (albumKey) {
    params.IndexName = "AlbumIndex";

    names["#album_key"] = "album_key";
    values[":album_key"] = albumKey;

    params.KeyConditionExpression = "#album_key = :album_key";

    addFilter(filters, names, values, "year", "year", year);
  } else if (year) {
    params.IndexName = "YearIndex";

    names["#year"] = "year";
    values[":year"] = Number(year);

    params.KeyConditionExpression = "#year = :year";
  } else {
    throw new Error("At least one field must be completed");
  }

  if (filters.length > 0) {
    params.FilterExpression = filters.join(" AND ");
  }

  const result = await docClient.send(new QueryCommand(params));

  return Promise.all((result.Items || []).map(formatSong));
}

router.get("/subscriptions", async (req, res) => {
  try {
    const { email } = req.query;

    const userResult = await docClient.send(
      new GetCommand({
        TableName: LOGIN_TABLE,
        Key: { email },
      }),
    );

    const user = userResult.Item;

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const subscriptions = await Promise.all(
      (user.subscriptions || []).map(formatSong),
    );

    return res.json({ subscriptions });
  } catch (error) {
    console.error("Get subscriptions error:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.post("/subscribe", async (req, res) => {
  try {
    const { email, song } = req.body;

    if (!email || !song) {
      return res.status(400).json({ message: "Email and song are required" });
    }

    const userResult = await docClient.send(
      new GetCommand({
        TableName: LOGIN_TABLE,
        Key: { email },
      }),
    );

    const user = userResult.Item;

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const subscriptions = user.subscriptions || [];

    const alreadyExists = subscriptions.some(
      (sub) =>
        normalize(sub.title) === normalize(song.title) &&
        normalize(sub.album) === normalize(song.album) &&
        normalize(sub.artist) === normalize(song.artist) &&
        Number(sub.year) === Number(song.year),
    );

    const subscriptionItem = {
      title: song.title,
      album: song.album,
      artist: song.artist,
      year: Number(song.year),
      artist_image_key: song.artist_image_key,
    };

    if (!alreadyExists) {
      subscriptions.push(subscriptionItem);
    }

    await docClient.send(
      new UpdateCommand({
        TableName: LOGIN_TABLE,
        Key: { email },
        UpdateExpression: "SET subscriptions = :subscriptions",
        ExpressionAttributeValues: {
          ":subscriptions": subscriptions,
        },
      }),
    );

    const formattedSong = await formatSong(subscriptionItem);

    return res.json({
      message: "Subscribed successfully",
      song: formattedSong,
    });
  } catch (error) {
    console.error("Subscribe error:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.delete("/subscribe", async (req, res) => {
  try {
    const { email, title, album, artist, year } = req.body;

    const userResult = await docClient.send(
      new GetCommand({
        TableName: LOGIN_TABLE,
        Key: { email },
      }),
    );

    const user = userResult.Item;

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const updatedSubscriptions = (user.subscriptions || []).filter(
      (song) =>
        !(
          normalize(song.title) === normalize(title) &&
          normalize(song.album) === normalize(album) &&
          normalize(song.artist) === normalize(artist) &&
          Number(song.year) === Number(year)
        ),
    );

    await docClient.send(
      new UpdateCommand({
        TableName: LOGIN_TABLE,
        Key: { email },
        UpdateExpression: "SET subscriptions = :subscriptions",
        ExpressionAttributeValues: {
          ":subscriptions": updatedSubscriptions,
        },
      }),
    );

    return res.json({ message: "Removed successfully" });
  } catch (error) {
    console.error("Remove subscription error:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

router.post("/search", async (req, res) => {
  try {
    const { title, album, artist, year } = req.body;

    if (!title && !album && !artist && !year) {
      return res.status(400).json({
        message: "At least one field must be completed",
      });
    }

    const songs = await queryMusic({ title, album, artist, year });

    if (songs.length === 0) {
      return res.json({
        message: "No result is retrieved. Please query again",
        songs: [],
      });
    }

    return res.json({
      message: "Songs retrieved successfully",
      songs,
    });
  } catch (error) {
    console.error("Search error:", error);
    return res.status(400).json({ message: error.message });
  }
});

module.exports = router;
