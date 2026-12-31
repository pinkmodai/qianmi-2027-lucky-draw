/**
 * 把运行所需文件同步到 `发布物/在线发布/`（WorkBuddy 部署目录）。
 * 白名单式复制，避免手工拷贝漏文件或残留测试数据。
 * 用法：node scripts/sync-release.mjs
 * 说明：统一用 copyFileSync 覆盖写入（不整目录删除），在 Windows 文件锁 / 回收站拦截环境更稳。
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = resolve(ROOT, "发布物", "在线发布");

const ROOT_FILES = [
  "package.json",
  "server.js",
  "index.html",
  "admin.html",
  "admin.css",
  "admin.js",
  "dashboard.html",
  "dashboard.css",
  "dashboard.js",
  "poster.html",
  "poster.css",
  "poster.js",
  "app.js",
  "sw.js",
  "styles.css",
  "visual-refresh.css",
  "manifest.webmanifest",
];

const ASSET_SKIP = new Set(["fortune"]); // assets/fortune 为历史占位目录，不上线

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function copyDir(sourceDir, targetDir, skipTopLevel = null) {
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    if (skipTopLevel && sourceDir === skipTopLevel.base && skipTopLevel.skip.has(entry.name)) continue;
    const source = join(sourceDir, entry.name);
    const target = join(targetDir, entry.name);
    if (entry.isDirectory()) copyDir(source, target, skipTopLevel);
    else copyFileSync(source, target);
  }
}

mkdirSync(TARGET, { recursive: true });
// 发布目录里的本地测试数据库不进入部署包（不整目录删除，避免 Windows 文件锁/回收站拦截）
if (existsSync(join(TARGET, "data"))) {
  try {
    rmSync(join(TARGET, "data"), { recursive: true, force: true });
  } catch (error) {
    console.warn(`提示：未能清理 ${join(TARGET, "data")}（${error.message}），发布前请确认该目录不存在`);
  }
}

for (const file of ROOT_FILES) {
  const source = join(ROOT, file);
  if (!existsSync(source)) {
    console.error(`缺少文件：${file}`);
    process.exit(1);
  }
  copyFileSync(source, join(TARGET, file));
}

for (const dir of ["shared", "src"]) {
  const source = join(ROOT, dir);
  if (existsSync(source)) copyDir(source, join(TARGET, dir));
}
copyDir(join(ROOT, "assets"), join(TARGET, "assets"), { base: join(ROOT, "assets"), skip: ASSET_SKIP });

const files = walk(TARGET);
const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
console.log(`已同步 ${files.length} 个文件，共 ${(bytes / 1048576).toFixed(1)} MB → ${relative(ROOT, TARGET)}`);
