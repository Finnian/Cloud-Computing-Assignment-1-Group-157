/*
  *
  * This script runs all the individual setup steps in sequence.
  * If any step fails, the process halts immediately to prevent cascading errors.
  * 
*/
const { execSync } = require("child_process");
const path = require("path");

const steps = [
  { file: "createLoginTable.js", label: "Create login table" },
  { file: "createMusicTable.js", label: "Create music table" },
  { file: "loadMusicData.js",    label: "Load song data into music table" },
  { file: "uploadImages.js",     label: "Upload artist images to S3" },
];

(async () => {
  for (const step of steps) {
    console.log(`\n${"─".repeat(60)}`);
    console.log(`▶  ${step.label}`);
    console.log(`${"─".repeat(60)}`);

    try {
      // Run each script in its own Node process so failures are isolated.
      execSync(`node ${path.join(__dirname, step.file)}`, { stdio: "inherit" });
    } catch (err) {
      console.error(`\n✗ Step "${step.label}" failed. Stopping.`);
      process.exit(1);
    }
  }

  console.log(`\n${"═".repeat(60)}`);
  console.log("✓  All setup steps completed successfully.");
  console.log(`${"═".repeat(60)}\n`);
})();
