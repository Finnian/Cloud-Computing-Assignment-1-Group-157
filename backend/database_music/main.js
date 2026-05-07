const createLoginTable = require("./create-login-table");
const createMusicTable = require("./create-music-table");

async function main() {
  console.log("Starting database setup...");

  console.log("\nCreating login table...");
  await createLoginTable.main();

  console.log("\nCreating music table, S3 bucket, and uploading images...");
  await createMusicTable.main();

  console.log("\nAll setup completed successfully.");
}

main().catch((error) => {
  console.error("Setup failed:", error);
});
