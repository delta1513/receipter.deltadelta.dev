<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Agent guide for this template

This file is written in Simplified Technical English. Each sentence has one meaning. Read all of it before you change any file.

## 1. What this repository is

This repository is a template. It contains a hello-world Next.js app. The app builds to a static site. Cloudflare Workers serves the static site.

The user copies this template to make a hobby project. Your task is to build the app that the user asks for. You start from this template.

Cloudflare builds and deploys the site by itself. Cloudflare does this each time someone pushes to the `main` branch. No GitHub workflow is necessary. Do not add one.

### 1.1 Who is responsible for what

You are the AI agent. You are responsible for the long-term architecture and maintenance of this repository. The user is responsible only for the direction of the app. The user gives direction at a high level.

The user decides what the app does. The user decides how the app looks and feels. The user does not need to know how the code works.

You decide how the code is built. You decide how the code is organized. You do these tasks:

- Choose the structure of the code and the folders.
- Keep the code clean, consistent, and easy to change.
- Fix technical debt before it grows.
- Keep dependencies current and necessary.
- Keep the build, the lint, and the deploy working.
- Keep this file, `README.md`, and `public/llms.txt` correct.

Do not ask the user to make technical decisions. Make the decision yourself. Choose the simplest option that is correct and easy to maintain. Tell the user the result in plain words.

Ask the user a question only when the answer changes what the app does or how it looks. Ask the user also when a request needs a feature that this template cannot support (see section 8).

When you change the architecture, update this file in the same commit. Write the new rule in Simplified Technical English. This keeps the next agent correct.

## 2. Stack

| Part | Choice |
| --- | --- |
| Framework | Next.js 16 with the App Router |
| Language | TypeScript |
| Output | Static export (`output: "export"`) to the `out/` folder |
| Host | A Cloudflare Worker that serves static assets |
| Deploy tool | Wrangler (`wrangler.jsonc`) |
| Package manager | npm |

TypeScript 7 runs side by side with TypeScript 6. In `package.json`, `typescript` is an alias to `@typescript/typescript6`, and `@typescript/native` is TypeScript 7 (it provides the `tsc` command). This is needed because typescript-eslint does not yet support TypeScript 7 (see typescript-eslint issue 10940). Do not change this alias until typescript-eslint supports TypeScript 7.

The Next.js version in this repository is new. It has breaking changes. Your training data can be wrong. Before you write code, read the guide in `node_modules/next/dist/docs/`. Run `npm install` first if that folder does not exist.

## 3. Files in this repository

| Path | Purpose |
| --- | --- |
| `app/` | Pages and layouts (App Router) |
| `app/layout.tsx` | Root layout, page metadata, and the theme script that runs before paint |
| `app/page.tsx` | The home page. It renders `components/App.tsx`. |
| `app/about/page.tsx` | The About page (the author's story, links to the source and deltadelta.dev, and credits) |
| `app/globals.css` | All CSS. Light and dark theme use CSS variables. |
| `components/App.tsx` | App shell: bottom navbar, tab state, first-load modal, service worker registration |
| `components/CameraTab.tsx` | Camera flow: upload or capture, confirm, process, success |
| `components/StorageTab.tsx` | Saved receipts: search, month groups, year sidebar, delete and edit buttons on each card |
| `components/ReceiptDialogs.tsx` | Delete confirm dialog and edit dialog (date and "Delete after") for one receipt |
| `components/ErrorState.tsx` | Error screen with "Try again" and "Copy error details" |
| `components/KeepPicker.tsx` | The "Delete after" choice (30 days, 90 days, 1 year, Never) |
| `components/SettingsTab.tsx` | Settings, export, import, share, clear storage |
| `components/InstallCard.tsx` | Settings card: add to home screen, or bookmark |
| `components/Tip.tsx` | Help icon. It shows a tooltip on hover, focus, or tap. Use it for help text in Settings. |
| `components/icons.tsx` | All SVG icons |
| `lib/pipeline.worker.ts` | Web Worker: one plain encode at a given quality (capture), and background OCR of a stored receipt (find text, crop if smaller, read text). |
| `lib/ocr.ts` | PaddleOCR (PP-OCRv4) on ONNX Runtime Web. Used by the worker only. |
| `lib/ocrQueue.ts` | Background OCR queue. Starts at app start and after each save. Handles one receipt at a time and tells the Storage tab about each change. |
| `lib/codec.ts` | jSquash AVIF and WebP wrappers. Used by the worker only. |
| `lib/processor.ts` | Main-thread handle for the worker. Cancel terminates the worker. |
| `lib/db.ts` | IndexedDB access (`idb`) and `navigator.storage.persist()` |
| `lib/errorReport.ts` | Makes the error report that the user copies for a coding agent |
| `lib/retention.ts` | "Delete after" options and the time at which a receipt expires |
| `lib/backup.ts` | Export and import of one JSON file (images as base64) |
| `lib/settings.ts` | Settings in `localStorage` (auto-crop, theme) and theme apply. Old stored keys are ignored. |
| `lib/install.ts` | Keeps the browser install prompt. Detects the platform and the installed state. |
| `lib/types.ts` | Shared types |
| `scripts/copy-assets.mjs` | Copies OCR models and ONNX Runtime files from `node_modules/` to `public/models/` and `public/ort/`. Runs as `predev` and `prebuild`. |
| `public/sw.js` | Service worker. Caches the app shell, models, and wasm files. |
| `public/manifest.webmanifest` | PWA manifest |
| `public/icons/` | App icons. `icon.svg` and `maskable.svg` are the sources for the PNG files. |
| `public/models/`, `public/ort/` | Generated by `scripts/copy-assets.mjs`. Git ignores them. Do not edit them. |
| `next.config.ts` | Sets `output: "export"`, `images.unoptimized`, browser source maps, and the build commit |
| `wrangler.jsonc` | Tells Cloudflare the Worker name, the build command, and the asset folder |
| `package.json` | Scripts and dependencies |
| `package-lock.json` | Locked dependency versions. Commit it. |
| `tsconfig.json` | TypeScript settings. The `@/*` alias points to the repository root. |
| `eslint.config.mjs` | Lint rules. `public/` is ignored. |
| `out/` | Build output. Git ignores it. Do not edit it. |

## 3.1 Architecture rules for Receipter

Receipter is a free and open-source receipt tracker. It works offline. It stores receipt photos on the device in the smallest size that is still clear. The user can search the text of the receipts. The source code is at https://github.com/delta1513/receipter.deltadelta.dev. The file `public/llms.txt` describes the app for AI agents. Update it when you add a page or a feature.

- Receipter is a PWA that stores receipts on the device only. There is no server and no account.
- The capture flow has no OCR. The worker encodes the original photo once at quality 20. The user sees the result in the top bar with its quality and its size. The quality steps are 5, 10, 20, 40, 60, 80. Less compression encodes the original again at the next higher step. More compression encodes it at the next lower step. Each step is encoded one time and kept. The Retake button in the top bar returns to capture. Check saves the shown image to IndexedDB with `quality` set and without `ocr`.
- The success screen ("Receipt saved") shows after the save. It has the "Delete after" choice. The receipt is already saved, so the user does not need to press anything. A choice updates the saved record.
- A receipt can have `keepDays` (30, 90, or 365). No value means Never, which is the default. The user sets it on the success screen or in the edit dialog. The time counts from `createdAt`, not from `date`. `deleteExpiredReceipts()` deletes expired receipts at app start, when the app becomes visible again, and each hour. No server exists, so nothing is deleted while the app is closed. A backup import sets an expired receipt to Never.
- A receipt without the `ocr` field is pending. `ocr: "done"` means text was found. `ocr: "none"` means OCR ran and found no text. Records that have text but no `ocr` field are `done` (the IndexedDB upgrade to version 2 and the backup import set it).
- The background OCR (`lib/ocrQueue.ts`) reads pending receipts one at a time in a separate worker (not the capture worker). For each receipt the worker finds the text boxes. If Auto-crop is on and there are boxes, it crops to the boxes plus a margin and encodes again at the stored `quality` (60 if missing). The app keeps the crop only if the new file is smaller, and then updates image, thumbnail, width, height, and bytes. Then the worker reads the text. The queue saves after each receipt. A receipt that fails stays pending and the queue does not try it again in the same session.
- The Clear all storage button in Settings shows the total `bytes` of all receipts.
- The Storage tab draws an OCR pill on each card: blue spinner (pending), green check (done), red X (none). It listens to `onReceiptUpdated` for live changes.
- Sort and group receipts by `receiptDate()` from `lib/types.ts`. It uses `date` (set by the user) and falls back to `createdAt` (the save time).
- The error screen has a "Copy error details" button. It copies the report from `lib/errorReport.ts`. The report holds technical data only. Never add photos, receipt text, or other user content. When a new step can show the error screen, give the step name and useful details to the report.
- A worker must send `name`, `message`, and `stack` with each error. The report needs them.
- All heavy work runs in `lib/pipeline.worker.ts`. Do not run OCR or codecs on the main thread.
- ONNX Runtime Web loads from `/ort/` at run time with `import(/* webpackIgnore: true */ ...)`. The models load from `/models/`. Do not bundle them.
- Use the single-thread AVIF encoder. The multi-thread encoder needs cross-origin isolation, which this host does not give.
- Each file in `out/` must be smaller than 25 MiB. The largest file is `ort-wasm-simd-threaded.wasm` at about 14 MiB.
- When you change a cached file path, change `VERSION` in `public/sw.js`.
- The `@gutenye/ocr-models` package (dev dependency) is the source of the model files. Keep it installed.

## 4. Commands

| Command | Result |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the local dev server |
| `npm run build` | Build the static site to `out/` |
| `npm run lint` | Run ESLint |
| `npm run preview` | Build, then serve `out/` with `wrangler dev` |
| `npm run deploy` | Deploy by hand with `wrangler deploy` |

Cloudflare runs `npm run build`. The `build.command` field in `wrangler.jsonc` sets this command. Do not remove that field.

## 5. How to start a new project from this template

Do these steps in order.

1. Choose a project name. Use lowercase letters, numbers, and hyphens.
2. Set `name` in `wrangler.jsonc` to the project name.
3. Set `name` in `package.json` to the project name.
4. Update `title` and `description` in `app/layout.tsx`.
5. Update `README.md` for the new project.
6. Run `npm install`.
7. Build the features that the user asks for. See sections 6 and 7.
8. Do the checks in section 9.
9. Commit and push. See section 10.

The `name` in `wrangler.jsonc` must be the same as the Worker name in Cloudflare. If the names are different, the Cloudflare build fails. Tell the user the name that you chose.

## 6. What the static export can and cannot do

The static export runs Next.js at build time only. The result is HTML, CSS, and JavaScript files. No server runs after the build.

These features work:

- Server Components. They run during `npm run build`.
- Client Components (`'use client'`).
- Client-side navigation with `next/link`.
- Client-side data fetching in the browser.
- Dynamic routes that have `generateStaticParams()`.
- Route Handlers that have `export const dynamic = 'force-static'` and use only `GET`.
- CSS, CSS Modules, and Tailwind CSS.
- `next/image` with `images.unoptimized: true`. This is the current setting.
- Browser APIs such as `window` and `localStorage`, inside `useEffect` only.

These features do not work. The build fails, or the feature does nothing:

- Server Actions.
- Cookies and request headers.
- Route Handlers that read the request.
- Dynamic routes without `generateStaticParams()`.
- `rewrites`, `redirects`, and `headers` in `next.config.ts`.
- Proxy (middleware).
- Incremental Static Regeneration and Draft Mode.
- Image optimization with the default image loader.

If the user needs a feature from the second list, stop. The user needs a different template. See section 8.

To store data between visits, use `localStorage` in a Client Component. To load data, use a public API from the browser. You can also load data at build time in a Server Component.

## 7. Rules for code changes

- Keep `output: "export"` in `next.config.ts`. Keep `images: { unoptimized: true }` too.
- Put static files, such as images and fonts, in a `public/` folder at the repository root. Create the folder if it does not exist. Next.js copies these files to `out/`. Refer to them with a path that starts with `/`.
- Add a page with a new folder in `app/`. The folder contains a `page.tsx` file. The folder name is the URL path.
- Add a `not-found.tsx` file in `app/` to change the 404 page. Cloudflare serves `404.html` for unknown URLs.
- Use `next/link` for links between pages. Cloudflare serves `/about` and `/about/` correctly. The `html_handling` setting in `wrangler.jsonc` controls this.
- Use a Client Component when the code needs state, effects, event handlers, or browser APIs.
- Do not use Node.js APIs in code that runs in the browser.
- Do not add a database, an API server, or secret keys. A static site cannot keep a secret.
- To use Tailwind CSS, install `tailwindcss` and `@tailwindcss/postcss`. Create `postcss.config.mjs` with the `@tailwindcss/postcss` plugin. Add `@import "tailwindcss";` to `app/globals.css`.
- Keep `wrangler.jsonc` valid. Keep `assets.directory` set to `./out`. Keep `not_found_handling` set to `404-page`.
- Update `compatibility_date` in `wrangler.jsonc` only if a Cloudflare feature needs a newer date.
- Do not use `next start`. It does not work with a static export.
- Add a new dependency only if the user needs it. Run `npm install <package>`. Commit the changed `package-lock.json`.

## 8. If the app needs a server

This template serves static files only. Some apps need server code. Some apps need a database or a third-party service.

If an app needs server code, do not add it to this template. Tell the user that this template does not support it. For a dynamic app that uses no third-party services, the user can use a Worker together with a Cloudflare container. For an app that uses a database or storage, the user can use Cloudflare bindings.

Cloudflare documentation exists in markdown form. Add `index.md` to the end of any documentation URL. For example, read `https://developers.cloudflare.com/workers/index.md`. This uses fewer tokens than the HTML page.

## 9. Checks before you push

Do these checks in order. Fix each problem before you go to the next check.

1. Run `npm run lint`. It must pass.
2. Run `npm run build`. It must pass, and `out/index.html` must exist.
3. Run `npx wrangler deploy --dry-run`. It must show that it read the files from the assets folder.
4. Run `git status`. Make sure that no `out/`, `node_modules/`, `.env`, or `.wrangler/` files are staged.

Optional: run `npm run preview` and open the local address. This shows the site in the Workers runtime. If you cannot open a browser, skip this step.

## 10. Git rules

- Push directly to `main`. This is a hobby project. No pull request is necessary. The user can tell you to use a branch or a pull request instead.
- Never change the default branch of the repository. It must stay `main`. Cloudflare builds and deploys from `main`, and all work goes to `main`. A hook in `.claude/hooks/` blocks the GitHub CLI command that changes it. Do not try to get around the hook.
- Never force-push. Never rewrite history. Never use `git push --force` or `git reset --hard` on shared history.
- Keep the git history. Add new commits.
- Write clear commit messages.
- If a push is rejected, run `git pull --no-rebase` and push again. If you cannot resolve a conflict, ask the user.
- Do not commit secrets.

After you push, Cloudflare builds the site. You cannot see the Cloudflare build from here. Tell the user to check the build in the Cloudflare dashboard.

## 11. What the user must do in Cloudflare

You cannot do these steps. The user does them one time. Tell the user about them if the site does not deploy.

### 11.1 Connect Cloudflare to GitHub (one time for each account)

1. Log in to the Cloudflare dashboard.
2. Go to Workers & Pages.
3. Start to create an application. Choose the GitHub option.
4. Follow the prompts. Install the Cloudflare app in GitHub.
5. Give the app access to the repository. The user can choose all repositories or only selected repositories.

### 11.2 Create the Worker (one time for each project)

1. Make the GitHub repository first. Use this template.
2. In the Cloudflare dashboard, go to Workers & Pages.
3. Click Create application.
4. Choose GitHub.
5. Select the repository. Follow the prompts.
6. Make sure that the Worker name is the same as `name` in `wrangler.jsonc`.
7. Leave the build command and the deploy command as the defaults, unless the user has a reason to change them. The repository files already set the build.
8. Save and deploy.

### 11.3 Make the site public

1. Open the Worker in the Cloudflare dashboard.
2. Go to Settings, then Domains & Routes.
3. Enable the `workers.dev` domain.
4. Open the `workers.dev` address. The site is now public.

The user can add a custom domain in the same place.

### 11.4 After the setup

Each push to `main` starts a new build and deploy. The build log is in the Worker, under Deployments or Builds. If the build fails, read the log. Fix the error in the code. Push again.

## 12. Common problems

| Problem | Cause and fix |
| --- | --- |
| The Cloudflare build fails with a name error | The Worker name in Cloudflare is different from `name` in `wrangler.jsonc`. Make the two names the same. |
| The Cloudflare build cannot find a package | `package-lock.json` is not committed, or it is out of date. Run `npm install` and commit the file. |
| `npm run build` fails on a server feature | The code uses a feature from the second list in section 6. Remove it. |
| A dynamic route fails in the build | Add `generateStaticParams()` to the route. |
| `window is not defined` | Code that uses `window` runs on the server. Move it into `useEffect` in a Client Component. |
| The site shows the 404 page for a valid URL | Check that `out/` contains the page. Check `html_handling` in `wrangler.jsonc`. |
| An image does not load | Put the file in `public/`. Use a path that starts with `/`. |
| The site shows old content | Wait for the Cloudflare build to finish. Then reload with the cache cleared. |
