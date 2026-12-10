/**
 * "Open a code folder" for Rifaq.ai, in the browser (File System Access API, Chrome and Edge).
 * Files stay on the user's machine: for each question the file tree and the few files that look
 * most relevant are attached, and nothing is written unless the user saves a code block.
 */

type DirHandle = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
  requestPermission?(o: { mode: "read" | "readwrite" }): Promise<PermissionState>;
};
export type FolderFile = { path: string; size: number; handle: FileSystemFileHandle };
export type CodeFolder = { name: string; root: FileSystemDirectoryHandle; files: FolderFile[]; skipped: number; cache: Map<string, string> };

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", ".nuxt", ".svelte-kit", "dist", "build", "out", "coverage", ".vercel", ".turbo", ".cache", "vendor", "__pycache__", ".venv", "venv", "target", ".idea", ".gradle", "Pods", "DerivedData", ".expo"]);
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|psd|svgz|mp[34]|mov|avi|mkv|webm|wav|ogg|flac|pdf|zip|gz|tgz|bz2|7z|rar|jar|war|class|exe|dll|so|dylib|bin|dat|db|sqlite3?|woff2?|ttf|otf|eot|map|lock|tsbuildinfo|min\.js|min\.css)$/i;
// Secrets never leave the machine, even if the question mentions them.
const SECRET = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|.*\.p12|.*\.pfx|id_rsa.*|id_ed25519.*|\.npmrc|\.netrc|credentials(\.json)?|secrets?\.(json|ya?ml))$/i;
const LOCKS = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|composer\.lock|Cargo\.lock|poetry\.lock|Gemfile\.lock)$/;
const MAX_FILES = 3000;
const MAX_FILE_BYTES = 200_000;
const BUDGET = 60_000;
const PER_FILE = 16_000;

export const folderSupported = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

/** Asks the user to pick a folder (read-only) and lists its text files. */
export async function openFolder(): Promise<CodeFolder | null> {
  let root: FileSystemDirectoryHandle;
  try {
    root = await (window as unknown as { showDirectoryPicker(o: { mode: "read" }): Promise<FileSystemDirectoryHandle> }).showDirectoryPicker({ mode: "read" });
  } catch {
    return null; // cancelled
  }
  const files: FolderFile[] = [];
  let skipped = 0;
  const walk = async (dir: FileSystemDirectoryHandle, prefix: string, depth: number) => {
    for await (const [name, h] of (dir as DirHandle).entries()) {
      if (files.length >= MAX_FILES) {
        skipped++;
        continue;
      }
      const path = prefix + name;
      if (h.kind === "directory") {
        if (SKIP_DIRS.has(name) || depth >= 12) continue;
        await walk(h as FileSystemDirectoryHandle, `${path}/`, depth + 1);
      } else if (BINARY.test(name) || SECRET.test(path) || LOCKS.test(path) || name === ".DS_Store") skipped++;
      else {
        const size = await (h as FileSystemFileHandle).getFile().then((f) => f.size).catch(() => -1);
        if (size < 0 || size > MAX_FILE_BYTES) skipped++;
        else files.push({ path, size, handle: h as FileSystemFileHandle });
      }
    }
  };
  await walk(root, "", 0);
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { name: root.name, root, files, skipped, cache: new Map() };
}

async function read(folder: CodeFolder, f: FolderFile) {
  const hit = folder.cache.get(f.path);
  if (hit != null) return hit;
  const text = await f.handle.getFile().then((x) => x.text()).catch(() => "");
  // A NUL byte means it isn't text after all.
  const clean = text.includes("\u0000") ? "" : text;
  folder.cache.set(f.path, clean);
  return clean;
}

const STOP = new Set("the and for with that this from have what when where which will would could should into about there their them then than your you are was were how why can does did not but all any use using make add fix get set please file files code function component page".split(" "));
const words = (q: string) => [...new Set((q.toLowerCase().match(/[a-z_][a-z0-9_]{2,}/g) ?? []).filter((w) => !STOP.has(w)))].slice(0, 24);

/** Picks the files for one question: ones named in it first, then by keyword hits in path and text. */
export async function folderContext(folder: CodeFolder, question: string): Promise<{ text: string; picked: string[] }> {
  const q = question.toLowerCase();
  const terms = words(question);
  const scored: { f: FolderFile; score: number }[] = [];
  // Reading every file would be slow in a big repo: score the smaller, likelier ones.
  const pool = folder.files.length > 1200 ? folder.files.filter((f) => terms.some((t) => f.path.toLowerCase().includes(t)) || f.size < 40_000).slice(0, 1200) : folder.files;
  await Promise.all(
    pool.map(async (f) => {
      const p = f.path.toLowerCase();
      const base = p.slice(p.lastIndexOf("/") + 1);
      let score = q.includes(p) ? 1000 : base.length > 4 && q.includes(base) ? 500 : 0;
      for (const t of terms) if (p.includes(t)) score += 6;
      if (terms.length) {
        const body = (await read(folder, f)).toLowerCase();
        for (const t of terms) {
          let n = 0;
          for (let i = body.indexOf(t); i >= 0 && n < 8; i = body.indexOf(t, i + t.length)) n++;
          score += n;
        }
      }
      if (/^(readme\.md|package\.json|pyproject\.toml|cargo\.toml|go\.mod)$/.test(p)) score += 3;
      if (score > 0) scored.push({ f, score });
    }),
  );
  scored.sort((a, b) => b.score - a.score || a.f.size - b.f.size);

  const tree = folder.files.map((f) => f.path).join("\n").slice(0, 14_000);
  let out = `Code context from the user's local folder "${folder.name}" (${folder.files.length} text files${folder.skipped ? `, ${folder.skipped} binary, large or secret files left out` : ""}).
You see the file list and only the files that looked most relevant to this message. If you need another file, ask for it by its path and the user can ask again mentioning it.
When you change or create a file, give the WHOLE new file in one fenced block whose opening line is the language followed by path=<relative path>, for example: \`\`\`ts path=src/lib/example.ts
The user can then save it into the folder with one click. Keep explanations short.

FILES
${tree}
`;
  const picked: string[] = [];
  for (const { f } of scored.slice(0, 14)) {
    const body = await read(folder, f);
    if (!body.trim()) continue;
    const part = `\n===== ${f.path} =====\n${body.length > PER_FILE ? `${body.slice(0, PER_FILE)}\n…(file cut at ${PER_FILE} characters)` : body}\n`;
    if (out.length + part.length > BUDGET) {
      if (picked.length) break;
      continue;
    }
    out += part;
    picked.push(f.path);
  }
  return { text: out, picked };
}

/** A path inside the folder: relative, no "..", no hidden secrets. */
export const safePath = (p: string) => {
  const path = p.trim().replace(/^\.\//, "");
  if (!path || path.length > 300 || path.startsWith("/") || /^[a-z]:/i.test(path) || path.includes("\\") || SECRET.test(path)) return null;
  const parts = path.split("/");
  if (parts.some((s) => !s || s === "." || s === ".." || s === ".git")) return null;
  return parts;
};

/** Writes one file into the folder (asks for write access the first time). Returns an error message or "". */
export async function saveToFolder(folder: CodeFolder, path: string, code: string): Promise<string> {
  const parts = safePath(path);
  if (!parts) return "That path isn't allowed.";
  try {
    const root = folder.root as DirHandle;
    if ((await root.requestPermission?.({ mode: "readwrite" })) === "denied") return "Write access to the folder was not allowed.";
    let dir: FileSystemDirectoryHandle = folder.root;
    for (const seg of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(seg, { create: true });
    const handle = await dir.getFileHandle(parts[parts.length - 1], { create: true });
    const w = await handle.createWritable();
    await w.write(code.endsWith("\n") ? code : `${code}\n`);
    await w.close();
    const rel = parts.join("/");
    folder.cache.set(rel, code);
    if (!folder.files.some((f) => f.path === rel)) folder.files.push({ path: rel, size: code.length, handle });
    return "";
  } catch (e) {
    return (e as Error).name === "NotAllowedError" ? "Write access to the folder was not allowed." : "The file couldn't be saved.";
  }
}
