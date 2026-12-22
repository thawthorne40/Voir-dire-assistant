# Voir Dire Assistant 2.0

Source-code export of the existing application, prepared for a private GitHub repository on December 21, 2026.

The application provides an interactive courtroom seating chart, customizable layout, juror numbers and names, question responses, notes, review reports, and shared trial sessions with near-real-time synchronization.

## Upload to GitHub

1. Extract the ZIP on your computer.
2. Visit https://github.com/new and create a **private** repository named `voir-dire-assistant`. Leave the options to initialize a README, license and .gitignore unchecked.
3. In the new repository, use **uploading an existing file** or **Add file > Upload files**. Select the extracted contents, preserving the `public/`, `db/` and `drizzle/` directories. Commit to the main branch. The README should appear on the repository's main page.
4. If using GitHub Desktop or Git instead, initialize a repository from the extracted directory, commit and publish it to your private GitHub account or organization.

GitHub stores and versions the code. It does not automatically run the full application. Existing trial sessions, users, invitations, live database records and browser-local data are **not** included in this export.

## Source structure

- `public/index.html`, `public/app.js`, `public/style.css`, `public/sw.js` — user interface, browser-local storage, trial editing and synchronization.
- `worker.js` — shared trial API for a Cloudflare Worker environment.
- `drizzle/0000_warm_vindicator.sql`, `db/schema.ts` — blank database schema for the shared trial service.
- `build.mjs` — produces `dist/server/index.js`, with static assets embedded in the Worker.
- `test.mjs` — automated tests with a simulated identity provider and SQLite database.
- `package.json` and lockfile — development dependencies for schema tooling.

The export retains the current application and tests. It omits generated build output, original Git history, the Sites project-specific hosting manifest, credentials and runtime data. The build script no longer copies that hosting manifest.

## Development and testing

With Node.js 24 installed, run these commands from the extracted directory.

```sh
node build.mjs
node test.mjs
```

The build and included test suite need no third-party packages. For optional database schema development, run `npm ci` before using the Drizzle tooling. The tests simulate authentication, membership, concurrent editing, attribution and synchronization. They do not exercise any real identity provider.

## Important — independent hosting

**This is a source export, not a production-ready standalone deployment. Do not deploy this Worker to the public internet as-is.**

The live ChatGPT Sites application currently depends on trusted request headers injected by the Sites authentication gateway. On another hosting service, those headers cannot be trusted from an incoming browser request. Before hosting it independently, replace that trust mechanism with server-side verification of identities and sessions (for example, a firm-approved Microsoft Entra ID sign-in), reject spoofed identity headers, and enforce invitation and per-trial authorization on every shared API operation. Configure a D1 binding named `DB` and apply the included migration to a fresh database. No existing trial data is migrated.

GitHub Pages only serves static assets and cannot run the shared Worker API or database. For full 2.0 functionality, pair a private GitHub repo with a backend host such as Cloudflare Workers and a database such as D1, or an equivalent firm-approved service.

Before using real juror information or attorney notes on independent hosting, verify authentication, access revocation, concurrent updates, storage/retention, backups and the firm's data-handling requirements. Do not commit juror lists, trial exports, attorney notes, credentials, tokens or API keys to the repository.

GitHub documentation:
- https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
