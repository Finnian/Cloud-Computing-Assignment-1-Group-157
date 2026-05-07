const fs = require("fs");
const path = require("path");
const axios = require("axios");
const dotenv = require("dotenv");

const {
  DynamoDBClient,
  CreateTableCommand,
  DescribeTableCommand,
} = require("@aws-sdk/client-dynamodb");

const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");

const {
  S3Client,
  CreateBucketCommand,
  PutObjectCommand,
} = require("@aws-sdk/client-s3");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const TABLE_NAME = "music";
const JSON_FILE = path.resolve(__dirname, "2026a2_songs.json");
const BUCKET_NAME = process.env.S3_BUCKET_NAME;

const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  sessionToken: process.env.AWS_SESSION_TOKEN,
};

const dynamoClient = new DynamoDBClient({
  region: process.env.AWS_REGION,
  credentials,
});

const docClient = DynamoDBDocumentClient.from(dynamoClient);

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials,
});

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function sanitizeFileName(value) {
  return value
    .replace(/[^a-zA-Z0-9-_ ]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function getImageExtension(url) {
  const cleanUrl = url.split("?")[0].toLowerCase();

  if (cleanUrl.endsWith(".png")) return "png";
  if (cleanUrl.endsWith(".webp")) return "webp";
  if (cleanUrl.endsWith(".gif")) return "gif";

  return "jpg";
}

function getContentType(extension) {
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  if (extension === "gif") return "image/gif";

  return "image/jpeg";
}

async function createS3BucketIfNotExists() {
  if (!BUCKET_NAME) {
    throw new Error("S3_BUCKET_NAME is missing in .env");
  }

  try {
    const params = { Bucket: BUCKET_NAME };

    if (process.env.AWS_REGION !== "us-east-1") {
      params.CreateBucketConfiguration = {
        LocationConstraint: process.env.AWS_REGION,
      };
    }

    await s3Client.send(new CreateBucketCommand(params));
    console.log(`S3 bucket created: ${BUCKET_NAME}`);
  } catch (error) {
    if (error.name === "BucketAlreadyOwnedByYou") {
      console.log(`S3 bucket already owned by you: ${BUCKET_NAME}`);
    } else if (error.name === "BucketAlreadyExists") {
      throw new Error(
        `Bucket name "${BUCKET_NAME}" is already taken. Choose a unique bucket name.`,
      );
    } else {
      throw error;
    }
  }
}

async function createMusicTable() {
  try {
    await dynamoClient.send(
      new CreateTableCommand({
        TableName: TABLE_NAME,

        AttributeDefinitions: [
          { AttributeName: "title_key", AttributeType: "S" },
          { AttributeName: "year", AttributeType: "N" },
          { AttributeName: "artist_key", AttributeType: "S" },
          { AttributeName: "album_key", AttributeType: "S" },
        ],

        KeySchema: [
          { AttributeName: "title_key", KeyType: "HASH" },
          { AttributeName: "year", KeyType: "RANGE" },
        ],

        LocalSecondaryIndexes: [
          {
            IndexName: "TitleArtistIndex",
            KeySchema: [
              { AttributeName: "title_key", KeyType: "HASH" },
              { AttributeName: "artist_key", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
          {
            IndexName: "TitleAlbumIndex",
            KeySchema: [
              { AttributeName: "title_key", KeyType: "HASH" },
              { AttributeName: "album_key", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
        ],

        GlobalSecondaryIndexes: [
          {
            IndexName: "ArtistTitleIndex",
            KeySchema: [
              { AttributeName: "artist_key", KeyType: "HASH" },
              { AttributeName: "title_key", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
          {
            IndexName: "ArtistYearIndex",
            KeySchema: [
              { AttributeName: "artist_key", KeyType: "HASH" },
              { AttributeName: "year", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
          {
            IndexName: "ArtistAlbumIndex",
            KeySchema: [
              { AttributeName: "artist_key", KeyType: "HASH" },
              { AttributeName: "album_key", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
          {
            IndexName: "YearArtistIndex",
            KeySchema: [
              { AttributeName: "year", KeyType: "HASH" },
              { AttributeName: "artist_key", KeyType: "RANGE" },
            ],
            Projection: { ProjectionType: "ALL" },
          },
        ],

        BillingMode: "PAY_PER_REQUEST",
      }),
    );

    console.log("music table creation started");
  } catch (error) {
    if (error.name === "ResourceInUseException") {
      console.log("music table already exists");
    } else {
      throw error;
    }
  }
}

async function waitForMusicTableActive() {
  while (true) {
    const result = await dynamoClient.send(
      new DescribeTableCommand({ TableName: TABLE_NAME }),
    );

    const status = result.Table.TableStatus;
    console.log(`music table status: ${status}`);

    if (status === "ACTIVE") break;

    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

function loadSongsFromJson() {
  const rawData = fs.readFileSync(JSON_FILE, "utf-8");
  const parsedData = JSON.parse(rawData);

  if (!parsedData.songs || !Array.isArray(parsedData.songs)) {
    throw new Error("JSON file must contain a songs array");
  }

  return parsedData.songs;
}

async function uploadImageToS3(song) {
  const sourceImageUrl = song.image_url || song.img_url;

  if (!sourceImageUrl) return "";

  const extension = getImageExtension(sourceImageUrl);

  const fileName = `${sanitizeFileName(song.title)}-${sanitizeFileName(
    song.album,
  )}.${extension}`;

  const key = `artist-images/${fileName}`;

  const response = await axios.get(sourceImageUrl, {
    responseType: "arraybuffer",
  });

  await s3Client.send(
    new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: Buffer.from(response.data),
      ContentType: getContentType(extension),
    }),
  );

  return key;
}

async function prepareSongsWithS3Keys(rawSongs) {
  const preparedSongs = [];

  for (const song of rawSongs) {
    const artistImageKey = await uploadImageToS3(song);

    preparedSongs.push({
      title_key: normalize(song.title),
      artist_key: normalize(song.artist),
      album_key: normalize(song.album),

      title: song.title,
      artist: song.artist,
      album: song.album,
      year: Number(song.year),

      artist_image_key: artistImageKey,
    });
  }

  console.log("Completed uploading images to S3");
  return preparedSongs;
}

async function insertSongs(songs) {
  for (const song of songs) {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: song,
      }),
    );
  }

  console.log("Completed inserting songs into table");
}

async function main() {
  await createS3BucketIfNotExists();
  await createMusicTable();
  await waitForMusicTableActive();

  const rawSongs = loadSongsFromJson();
  const songsWithS3Keys = await prepareSongsWithS3Keys(rawSongs);

  await insertSongs(songsWithS3Keys);

  console.log("Music setup completed successfully");
}

if (require.main === module) {
  main().catch((error) => {
    console.error("create-music-table failed:", error);
  });
}

module.exports = { main };
