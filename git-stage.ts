import { execSync } from "child_process";

try {
  console.log("Starting Git initialization...");

  // 1. Initialize git if not already initialized
  try {
    execSync("git rev-parse --is-inside-work-tree", { stdio: "ignore" });
    console.log("Git repository already initialized.");
  } catch {
    execSync("git init", { stdio: "inherit" });
    console.log("Initialized empty Git repository.");
  }

  // 2. Configure git user info
  execSync('git config user.name "ZetAI Developer"', { stdio: "inherit" });
  execSync('git config user.email "developerpubgm23@gmail.com"', { stdio: "inherit" });
  console.log("Git user configuration updated.");

  // 3. Stage files
  execSync("git add .", { stdio: "inherit" });
  console.log("Staged all files.");

  // 4. Create initial commit
  // Check if there are any changes to commit first
  const status = execSync("git status --porcelain", { encoding: "utf8" });
  if (status.trim().length > 0) {
    execSync('git commit -m "Initial commit from ZetAI - Professional AI Assistant"', { stdio: "inherit" });
    console.log("Created initial commit.");
  } else {
    console.log("Nothing to commit, working tree clean.");
  }

} catch (error: any) {
  console.error("Git operations failed:", error.message || error);
}
