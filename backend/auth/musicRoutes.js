const express = require("express");
const {
  GetCommand,
  UpdateCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");
const docClient = require("./dynamodbClient");

const router = express.Router();

const LOGIN_TABLE = "login";
const MUSIC_TABLE = "music";

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function buildImageUrl(key) {
  if (!key) return "";

  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}

function formatSong(song) {
  return {
    title: song.title,
    album: song.album,
    artist: song.artist,
    year: song.year,
    artist_image_key: song.artist_image_key,
    image_url: buildImageUrl(song.artist_image_key),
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

  let params = {
    TableName: MUSIC_TABLE,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  };

  if (titleKey && artistKey) {
    params.IndexName = "TitleArtistIndex";
    names["#title_key"] = "title_key";
    names["#artist_key"] = "artist_key";
    values[":title_key"] = titleKey;
    values[":artist_key"] = artistKey;
    params.KeyConditionExpression =
      "#title_key = :title_key AND #artist_key = :artist_key";

    addFilter(filters, names, values, "album_key", "album_key", album);
    addFilter(filters, names, values, "year", "year", year);
  } else if (titleKey && albumKey) {
    params.IndexName = "TitleAlbumIndex";
    names["#title_key"] = "title_key";
    names["#album_key"] = "album_key";
    values[":title_key"] = titleKey;
    values[":album_key"] = albumKey;
    params.KeyConditionExpression =
      "#title_key = :title_key AND #album_key = :album_key";

    addFilter(filters, names, values, "artist_key", "artist_key", artist);
    addFilter(filters, names, values, "year", "year", year);
  } else if (titleKey) {
    names["#title_key"] = "title_key";
    values[":title_key"] = titleKey;
    params.KeyConditionExpression = "#title_key = :title_key";

    addFilter(filters, names, values, "album_key", "album_key", album);
    addFilter(filters, names, values, "artist_key", "artist_key", artist);
    addFilter(filters, names, values, "year", "year", year);
  } else if (artistKey && albumKey) {
    params.IndexName = "ArtistAlbumIndex";
    names["#artist_key"] = "artist_key";
    names["#album_key"] = "album_key";
    values[":artist_key"] = artistKey;
    values[":album_key"] = albumKey;
    params.KeyConditionExpression =
      "#artist_key = :artist_key AND #album_key = :album_key";

    addFilter(filters, names, values, "year", "year", year);
  } else if (artistKey && year) {
    params.IndexName = "ArtistYearIndex";
    names["#artist_key"] = "artist_key";
    names["#year"] = "year";
    values[":artist_key"] = artistKey;
    values[":year"] = Number(year);
    params.KeyConditionExpression =
      "#artist_key = :artist_key AND #year = :year";

    addFilter(filters, names, values, "album_key", "album_key", album);
  } else if (artistKey) {
    params.IndexName = "ArtistYearIndex";
    names["#artist_key"] = "artist_key";
    values[":artist_key"] = artistKey;
    params.KeyConditionExpression = "#artist_key = :artist_key";

    addFilter(filters, names, values, "album_key", "album_key", album);
  } else if (year) {
    params.IndexName = "YearArtistIndex";
    names["#year"] = "year";
    values[":year"] = Number(year);
    params.KeyConditionExpression = "#year = :year";

    addFilter(filters, names, values, "artist_key", "artist_key", artist);
    addFilter(filters, names, values, "album_key", "album_key", album);
  } else {
    throw new Error(
      "This search needs an index with album as partition key. Add AlbumYearIndex or AlbumTitleIndex.",
    );
  }

  if (filters.length > 0) {
    params.FilterExpression = filters.join(" AND ");
  }

  const result = await docClient.send(new QueryCommand(params));
  return (result.Items || []).map(formatSong);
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

    const subscriptions = (user.subscriptions || []).map((song) => ({
      title: song.title,
      album: song.album,
      artist: song.artist,
      year: Number(song.year),
      artist_image_key: song.artist_image_key,
      image_url: buildImageUrl(song.artist_image_key),
    }));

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

    return res.json({
      message: "Subscribed successfully",
      song: {
        ...subscriptionItem,
        image_url: buildImageUrl(subscriptionItem.artist_image_key),
      },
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
