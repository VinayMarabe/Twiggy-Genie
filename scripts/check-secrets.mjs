import { execFileSync } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const repositoryFiles = [...new Set([...tracked, ...untracked])];

const patterns = [
  ["OpenRouter key", new RegExp(["sk-or", "-", "[A-Za-z0-9_-]{8,}"].join(""), "i")],
  ["NVIDIA NIM key", new RegExp(["nvapi", "-", "[A-Za-z0-9_-]{8,}"].join(""), "i")],
  ["Database URL with credentials", /postgres(?:ql)?:\/\/(?!USER:PASSWORD@)[^\s:/]+:[^\s@]+@/i],
  ["Service role credential assignment", new RegExp(["service", "_role\\s*(?:=|:)\\s*[\\\"']?[^\\s\\\"',;]+"].join(""), "i")],
];

const leaks = [];
const largeFiles = [];
for (const relative of repositoryFiles) {
  const absolute = path.join(root, relative);
  let info;
  try { info = await stat(absolute); } catch { continue; }
  if (!info.isFile()) continue;
  if (info.size > 5 * 1024 * 1024) largeFiles.push({ relative, size: info.size });
  if (info.size > 25 * 1024 * 1024) continue;

  let content;
  try { content = await readFile(absolute, "utf8"); } catch { continue; }
  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    for (const [label, pattern] of patterns) {
      if (pattern.test(lines[index])) leaks.push({ relative, line: index + 1, label });
      pattern.lastIndex = 0;
    }
  }
}

if (leaks.length) {
  console.error("Potential tracked secrets found (file and category only; values are not printed):");
  for (const leak of leaks) console.error(`- ${leak.relative}:${leak.line} ${leak.label}`);
}
if (largeFiles.length) {
  console.log("Repository files larger than 5 MB (tracked and untracked):");
  for (const file of largeFiles) console.log(`- ${file.relative} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
} else {
  console.log("No repository files larger than 5 MB.");
}
if (leaks.length) process.exitCode = 1;
