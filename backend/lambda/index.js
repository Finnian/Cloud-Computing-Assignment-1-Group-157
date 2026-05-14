const jwt = require("jsonwebtoken");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  QueryCommand,
  ScanCommand,
} = require("@aws-sdk/lib-dynamodb");

const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const REGION = process.env.AWS_REGION || "us-east-1";
const LOGIN_TABLE = process.env.LOGIN_TABLE || "login";
const MUSIC_TABLE = process.env.MUSIC_TABLE || "music";
const BUCKET_NAME = process.env.S3_BUCKET_NAME;

const dynamoClient = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const s3Client = new S3Client({ region: REGION });

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
      "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    },
    body: JSON.stringify(body),
  };
}

function parseBody(event) {
  if (!event.body) return {};
  return typeof event.body === "string" ? JSON.parse(event.body) : event.body;
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

async function imageUrl(key) {
  if (!key || !BUCKET_NAME) return "";

  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

async function formatSong(song) {
  return {
    title: song.title,
    album: song.album,
    artist: song.artist,
    year: Number(song.year),
    artist_image_key: song.artist_image_key,
    image_url: await imageUrl(song.artist_image_key),
  };
}

async function login(event) {
  const { email, password } = parseBody(event);

  const result = await docClient.send(
    new GetCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
    })
  );

  const user = result.Item;

  if (!user || user.password !== password) {
    return response(401, { message: "email or password is invalid" });
  }

  const token = jwt.sign(
    { email: user.email, user_name: user.user_name },
    process.env.JWT_SECRET || "dev-secret",
    { expiresIn: "1h" }
  );

  return response(200, {
    message: "Login successful",
    token,
    email: user.email,
    user_name: user.user_name,
  });
}

async function register(event) {
  const { email, user_name, password } = parseBody(event);

  const result = await docClient.send(
    new GetCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
    })
  );

  if (result.Item) {
    return response(409, { message: "The email already exists" });
  }

  await docClient.send(
    new PutCommand({
      TableName: LOGIN_TABLE,
      Item: {
        email,
        user_name,
        password,
        subscriptions: [],
      },
    })
  );

  return response(201, { message: "Registration successful" });
}

async function subscriptions(event) {
  const email = event.queryStringParameters?.email;

  const result = await docClient.send(
    new GetCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
    })
  );

  if (!result.Item) {
    return response(404, { message: "User not found" });
  }

  const subs = result.Item.subscriptions || [];
  const formatted = await Promise.all(subs.map(formatSong));

  return response(200, { subscriptions: formatted });
}

function addFilter(filters, names, values, attrName, attrKey, value) {
  if (!value) return;

  names[`#${attrKey}`] = attrName;
  values[`:${attrKey}`] = attrKey === "year" ? Number(value) : normalize(value);
  filters.push(`#${attrKey} = :${attrKey}`);
}

async function searchMusic(event) {
  const { title, album, artist, year } = parseBody(event);

  if (!title && !album && !artist && !year) {
    return response(400, { message: "At least one field must be completed" });
  }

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
  } else if (artistKey) {
    params.IndexName = "ArtistYearIndex";
    names["#artist_key"] = "artist_key";
    values[":artist_key"] = artistKey;
    params.KeyConditionExpression = "#artist_key = :artist_key";
  } else if (year) {
    params.IndexName = "YearArtistIndex";
    names["#year"] = "year";
    values[":year"] = Number(year);
    params.KeyConditionExpression = "#year = :year";
  } else {
    params.FilterExpression = [];
    const scanNames = {};
    const scanValues = {};

    if (albumKey) {
      scanNames["#album_key"] = "album_key";
      scanValues[":album_key"] = albumKey;
      params = {
        TableName: MUSIC_TABLE,
        FilterExpression: "#album_key = :album_key",
        ExpressionAttributeNames: scanNames,
        ExpressionAttributeValues: scanValues,
      };

      const scanResult = await docClient.send(new ScanCommand(params));
      const songs = await Promise.all((scanResult.Items || []).map(formatSong));

      if (songs.length === 0) {
        return response(200, {
          message: "No result is retrieved. Please query again",
          songs: [],
        });
      }

      return response(200, {
        message: "Songs retrieved successfully",
        songs,
      });
    }
  }

  if (filters.length > 0) {
    params.FilterExpression = filters.join(" AND ");
  }

  const result = await docClient.send(new QueryCommand(params));
  const songs = await Promise.all((result.Items || []).map(formatSong));

  if (songs.length === 0) {
    return response(200, {
      message: "No result is retrieved. Please query again",
      songs: [],
    });
  }

  return response(200, {
    message: "Songs retrieved successfully",
    songs,
  });
}

async function subscribe(event) {
  const { email, song } = parseBody(event);

  const result = await docClient.send(
    new GetCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
    })
  );

  const user = result.Item;

  if (!user) {
    return response(404, { message: "User not found" });
  }

  const subscriptions = user.subscriptions || [];

  const alreadyExists = subscriptions.some(
    (sub) =>
      normalize(sub.title) === normalize(song.title) &&
      normalize(sub.album) === normalize(song.album) &&
      normalize(sub.artist) === normalize(song.artist) &&
      Number(sub.year) === Number(song.year)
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
    })
  );

  return response(200, {
    message: "Subscribed successfully",
    song: await formatSong(subscriptionItem),
  });
}

async function removeSubscription(event) {
  const { email, title, album, artist, year } = parseBody(event);

  const result = await docClient.send(
    new GetCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
    })
  );

  const user = result.Item;

  if (!user) {
    return response(404, { message: "User not found" });
  }

  const updatedSubscriptions = (user.subscriptions || []).filter(
    (song) =>
      !(
        normalize(song.title) === normalize(title) &&
        normalize(song.album) === normalize(album) &&
        normalize(song.artist) === normalize(artist) &&
        Number(song.year) === Number(year)
      )
  );

  await docClient.send(
    new UpdateCommand({
      TableName: LOGIN_TABLE,
      Key: { email },
      UpdateExpression: "SET subscriptions = :subscriptions",
      ExpressionAttributeValues: {
        ":subscriptions": updatedSubscriptions,
      },
    })
  );

  return response(200, { message: "Removed successfully" });
}

exports.handler = async (event) => {
  try {
    const method = event.httpMethod;
    const path = event.path;

    if (method === "OPTIONS") {
      return response(200, { message: "CORS OK" });
    }

    if (method === "POST" && path.endsWith("/auth/login")) {
      return await login(event);
    }

    if (method === "POST" && path.endsWith("/auth/register")) {
      return await register(event);
    }

    if (method === "GET" && path.endsWith("/music/subscriptions")) {
      return await subscriptions(event);
    }

    if (method === "POST" && path.endsWith("/music/search")) {
      return await searchMusic(event);
    }

    if (method === "POST" && path.endsWith("/music/subscribe")) {
      return await subscribe(event);
    }

    if (method === "DELETE" && path.endsWith("/music/subscribe")) {
      return await removeSubscription(event);
    }

    return response(404, {
      message: `No route for ${method} ${path}`,
    });
  } catch (error) {
    console.error(error);
    return response(500, {
      message: "Server error",
      error: error.message,
    });
  }
};