# CALCulator

CALCulator pairs a 20-stage calculus campaign with 17 JEE mathematics foundation rooms. Start with fractions and functions, then work through quadratics, inequalities, logarithms, trigonometry, coordinate geometry, sequences, binomial patterns, complex numbers, counting, probability, matrices, vectors, 3D geometry, and conics. Each room starts in plain language, has an adjustable mini-lab, collects its core formulas, and ends with a quick self-check. Signed-in learners can save training clears and toolkit XP to the server. Toolkit XP is intentionally separate from calculus leaderboard scores.

The site is a small Node.js service with no frontend build step or analytics. Interactive graphs and diagrams use browser JavaScript and SVG. Anime.js is bundled locally for page-reveal and control feedback animations; reduced-motion settings are respected, and the app's math labs do not depend on the animation library. The tutor offers a built-in guided reply; generative tutor answers are optional. A service worker caches the app shell and lesson assets for offline reading; it deliberately does not cache account or API responses.

## Run it

Install [Node.js 22.13 or later](https://nodejs.org/) and run these commands from the project folder in PowerShell:

```powershell
npm start
```

Open <http://localhost:3000>. The server uses Node's built-in SQLite support; no separate database server is needed. The browser animation library is already bundled under `public\vendor`.

## Course tools

- Read the complete 20-lesson course without creating an account.
- Explore 17 interactive JEE math foundation rooms, from logarithms and trigonometry to matrices, vectors, and conics. Clear rooms and save toolkit XP with a learner account.
- Drag the slope and rectangle-count controls in the derivative and Riemann-sum simulations.
- Use **Ctrl + K** to find a chapter, concept, or formula.
- Work through server-checked calculus puzzles: a first correct clear awards 25 XP, and logging a lesson awards 5 XP. Earn campaign ranks and compare XP on the shared leaderboard.
- Create an account when you want private chapter notes, saved progress, and scheduled review cards.
- Open **Focus Room** for an optional 5, 15, or 25 minute study timer.
- Print the formula notebook or save it as a PDF from the browser's print dialog.
- Search current YouTube results for 3Blue1Brown, Mohit Tyagi, Physics Wallah, and Khan Academy.
- Install CALCulator from a supported browser and keep the course shell, toolkit rooms, and lesson materials available offline after the first visit. Account, leaderboard, puzzle, notes, and saved completion updates still need the server.

Flashcard intervals are simple and transparent: **Again** returns a card in ten minutes; the other ratings schedule its next visit further out. Nothing depends on a streak.

## Accounts and privacy

Account passwords are salted and hashed with Node's built-in `scrypt`. Sign-in uses a random, 30-day, HTTP-only, same-site cookie. A sign-in username stays private; only a learner's chosen display name, points, and puzzle count appear on the public leaderboard. Account creation is limited to ten attempts per network address per 15 minutes. The app does not collect email addresses and has no password-reset service; a learner who loses their password will need a new account.

This is a self-contained course service, not a hosted identity provider. The server operator can access the SQLite database, which contains usernames, password hashes, session hashes, saved notes, review schedules, course scores, and toolkit completion records. Keep that file access-controlled, use a unique password, and enter a nickname rather than personal information. Back up the SQLite database; there is no account recovery.

## Database and deployment

The app uses SQLite built into supported Node.js releases; the first run creates `data/fieldnotes.sqlite`. The database uses foreign keys, write-ahead logging, a five-second lock timeout, database transactions, uniqueness constraints, and indexes for leaderboard and review lookups. Existing `data/leaderboard.json` records are imported once at startup and left in place as the source of the migration.

By default the HTTP server listens only on `127.0.0.1`. For a private classroom network, set a port, a data folder on a **local persistent disk**, and an explicit bind address:

```powershell
$env:HOST = "0.0.0.0"
$env:PORT = "3000"
$env:CALCULUS_DATA_DIR = "D:\CourseData\fieldnotes"
npm start
```

For a public site, place a TLS reverse proxy in front of the app, keep Node bound to `127.0.0.1`, set `NODE_ENV=production` so session cookies get the `Secure` flag, and keep SQLite on a persistent local disk. Do not expose the app's plain HTTP port directly to the public internet, and do not put its database on a network filesystem. Use **one Node application process per SQLite database**; SQLite is not a shared database for multiple machines or stateless serverless instances. For a multi-region or replicated deployment, move the data layer to PostgreSQL and add verified email-based recovery, tighter operational rate limits, and database backups.

To back up consistently, stop the app first (`Ctrl+C` in the terminal running it), copy `data\fieldnotes.sqlite` or the file in your chosen data directory, and then restart the app. SQLite can recreate its WAL files on its next start.

## Optional AI tutor

The guided tutor works without a key. To enable generated explanations, set a private OpenAI API key **in the server's environment only**:

```powershell
$env:OPENAI_API_KEY = "your-private-key"
$env:OPENAI_MODEL = "gpt-4o-mini"
npm start
```

The key never reaches the browser. A learner's question and its chapter context are sent to OpenAI only when the server has a key; API usage may incur charges. The rest of the course does not depend on it. Remove the variable and restart the app to return to guided mode.
