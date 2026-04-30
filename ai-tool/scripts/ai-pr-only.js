//- just check with test dev




// - Checking setup two second try
const { execSync, execFileSync } = require("child_process");
const fs = require("fs");
const { generatePR, generateCodeReview } = require("./ai-generate");

try {
  console.log("\n🚀 Auto PR System Started...\n");

  const branch = execSync("git rev-parse --abbrev-ref HEAD")
    .toString()
    .trim();

  if (["main", "dev", "HEAD"].includes(branch)) {
    console.log("⛔ Skipping base branch");
    process.exit(0);
  }

  const commitMsg = execSync("git log -1 --pretty=%B").toString().trim();
  if (!commitMsg.includes("[ai-pr]")) {
    console.log("⏩ Skipping AI PR generation (no [ai-pr] flag in commit message)");
    process.exit(0);
  }

  // 🔹 Check if GitHub CLI (gh) is installed
  try {
    execSync("gh --version", { stdio: "ignore" });
  } catch {
    console.log("❌ GitHub CLI (gh) is not installed. Please install it first.");
    process.exit(1);
  }

  // 🔹 Check if Ollama is installed
  try {
    execSync("ollama --version", { stdio: "ignore" });
  } catch {
    console.log("❌ Ollama is not installed. Please install it first to generate AI PRs.");
    process.exit(1);
  }

  // 🔹 Check if an OPEN PR already exists
  let hasOpenPR = false;
  try {
    const prs = JSON.parse(execSync(`gh pr list --head ${branch} --state open --json number`).toString());
    hasOpenPR = prs.length > 0;
  } catch (e) {
    console.log("⚠️ Could not check PR status, proceeding assuming no PR.");
  }

  console.log("⬆️ Pushing branch...");
  execSync(`git push -u origin ${branch}`, { stdio: "inherit" });

  if (hasOpenPR) {
    console.log("✅ Branch pushed. An open PR already exists.");
    console.log("🤖 Generating strict code review for new commits...");
    
    let reviewDiff = "";
    try {
        reviewDiff = execSync("git diff HEAD~1...HEAD", { maxBuffer: 1024 * 1024 * 10 }).toString().slice(0, 20000);
    } catch {
        reviewDiff = execSync("git diff origin/dev...HEAD", { maxBuffer: 1024 * 1024 * 10 }).toString().slice(0, 20000);
    }

    const reviewContent = generateCodeReview(reviewDiff);
    
    console.log("💬 Posting review comment to PR...");
    execFileSync("gh", ["pr", "comment", branch, "--body", reviewContent], { stdio: "inherit" });

    console.log("\n✅ Local AI Review Added Successfully!\n");
    process.exit(0);
  }

  const diff = execSync("git diff origin/dev...HEAD", { maxBuffer: 1024 * 1024 * 10 })
    .toString()
    .slice(0, 20000); // prevent overload

  console.log("🤖 Generating AI PR...");
  const aiContent = generatePR(commitMsg, diff);

  // Extract title
  const lines = aiContent.split("\n");
  const titleIndex = lines.findIndex(l => l.includes("PR Title"));
  const title = lines[titleIndex + 1] || commitMsg;

  console.log("🚀 Creating PR...");

  execFileSync("gh", [
    "pr", "create",
    "--base", "dev",
    "--head", branch,
    "--title", title,
    "--body", aiContent
  ], { stdio: "inherit" });

  console.log("💬 Adding AI comment...");
  execSync(`gh pr comment ${branch} --body "🤖 AI Review Added in PR body"`);

  console.log("\n✅ PR Created with AI Review!\n");

} catch (err) {
  console.log("\n❌ Error:", err.message);
}