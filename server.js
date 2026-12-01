const http = require("node:http");
const fsSync = require("node:fs");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { DatabaseSync } = require("node:sqlite");
const physicsCourse = require("./PhysicsLab-FINAL/PhysicsLab-FINAL/node-version/topics");

const root = __dirname;
const dataDir = path.resolve(process.env.CALCULUS_DATA_DIR || path.join(root, "data"));
const databaseFile = path.join(dataDir, "fieldnotes.sqlite");
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "127.0.0.1";
fsSync.mkdirSync(dataDir, { recursive: true });

const challenges = [
  { id: "slope-01", chapter: 1, prompt: "A line climbs 12 units while you move 3 units right. What is its slope?", answers: ["4"] },
  { id: "function-01", chapter: 2, prompt: "If f(x) = 2x + 1, what is f(4)?", answers: ["9"] },
  { id: "limit-01", chapter: 3, prompt: "As x approaches 3, what does x² approach?", answers: ["9"] },
  { id: "continuity-01", chapter: 4, prompt: "For continuity of f at a, the limit of f(x) as x approaches a must equal which value?", answers: ["f(a)", "fa"] },
  { id: "derivative-01", chapter: 5, prompt: "The slope of f(x) = x² at x = 3 is what?", answers: ["6"] },
  { id: "rules-01", chapter: 6, prompt: "Differentiate 5x³. Give your answer as a number when x = 2.", answers: ["60"] },
  { id: "chain-01", chapter: 7, prompt: "Differentiate (2x + 1)² at x = 1. What number do you get?", answers: ["20"] },
  { id: "implicit-01", chapter: 8, prompt: "On x² + y² = 25, what is dy/dx at (3, 4)?", answers: ["-0.75", "-3/4"] },
  { id: "curve-01", chapter: 9, prompt: "For f(x) = x², is the graph concave up or concave down? Type up or down.", answers: ["up", "upward"] },
  { id: "optimization-01", chapter: 10, prompt: "A rectangle has perimeter 20. What is its greatest possible area?", answers: ["25"] },
  { id: "antiderivative-01", chapter: 11, prompt: "One antiderivative of 3x² is what? Include + C.", answers: ["x^3+c", "x³+c", "x^3 + c"] },
  { id: "riemann-01", chapter: 12, prompt: "The area under y = 2 from x = 0 to x = 5 is what?", answers: ["10"] },
  { id: "ftc-01", chapter: 13, prompt: "Evaluate the integral of 2x from 0 to 3.", answers: ["9"] },
  { id: "substitution-01", chapter: 14, prompt: "What is the integral of 2x cos(x²) dx? Give one antiderivative.", answers: ["sin(x^2)+c", "sin(x²)+c", "sin(x^2) + c"] },
  { id: "parts-01", chapter: 15, prompt: "Differentiate x sin(x) using the product rule.", answers: ["sin(x)+xcos(x)", "sin x+x cos x"] },
  { id: "trig-01", chapter: 16, prompt: "What is the derivative of sin(x) at x = 0?", answers: ["1"] },
  { id: "fractions-01", chapter: 17, prompt: "What is the integral of 1/x from 1 to e?", answers: ["1"] },
  { id: "applications-01", chapter: 18, prompt: "The area between y = x and the x-axis from x = 0 to x = 4 is what?", answers: ["8"] },
  { id: "series-01", chapter: 19, prompt: "What is the sum of the infinite geometric series 1 + 1/2 + 1/4 + …?", answers: ["2"] },
  { id: "equations-01", chapter: 20, prompt: "If dy/dx = 2x and y = 3 when x = 0, what is y when x = 2?", answers: ["7"] }
];

const publicChallenges = challenges.map(({ id, chapter, prompt }) => ({ id, chapter, prompt }));
const toolkitModuleIds = new Set([
  "sets", "number-fluency", "functions", "quadratics", "inequalities", "exponents-logs",
  "trigonometry", "coordinate-geometry", "sequences", "binomial", "complex", "counting",
  "probability", "matrices", "vectors", "3d-geometry", "conics"
]);
const physicsTopicIds = new Set(physicsCourse.topics.map(topic => topic.id));

const flashcards = [
  { id: "card-01", chapter: 1, front: "How do you find the slope between two points?", back: "Divide the vertical change by the horizontal change: (y₂ − y₁)/(x₂ − x₁)." },
  { id: "card-02", chapter: 2, front: "What is a function?", back: "A rule that gives each allowed input exactly one output. Its domain lists allowed inputs; its range lists possible outputs." },
  { id: "card-03", chapter: 3, front: "What does a limit describe?", back: "The value the outputs approach as x gets closer to a chosen input." },
  { id: "card-04", chapter: 4, front: "When is f continuous at a?", back: "When f(a) exists and the two-sided limit as x approaches a exists and equals f(a)." },
  { id: "card-05", chapter: 5, front: "What is the derivative from first principles?", back: "f′(x) = limₕ→₀ [f(x + h) − f(x)]/h: the slope at one instant or point." },
  { id: "card-06", chapter: 6, front: "What does the power rule say?", back: "The derivative of xⁿ is n xⁿ⁻¹." },
  { id: "card-07", chapter: 7, front: "How does the chain rule work?", back: "For f(g(x)), differentiate the outside at the inside, then multiply by the derivative of the inside." },
  { id: "card-08", chapter: 8, front: "How do you implicitly differentiate y² with respect to x?", back: "Use the chain rule: 2y(dy/dx). y depends on x, so keep its derivative." },
  { id: "card-09", chapter: 9, front: "What does f′′(x) > 0 tell you?", back: "The graph is concave up there: its slope is increasing." },
  { id: "card-10", chapter: 10, front: "What is a first step for an optimization problem?", back: "Name the variables, sketch the constraint, reduce the objective to one variable, and check its domain and endpoints." },
  { id: "card-11", chapter: 11, front: "Why does an indefinite integral include + C?", back: "Every constant has derivative zero, so all antiderivatives differ by a constant." },
  { id: "card-12", chapter: 12, front: "What does a definite integral add up?", back: "A changing quantity across an interval, represented by the limit of thin-strip sums." },
  { id: "card-13", chapter: 13, front: "What is the Fundamental Theorem of Calculus?", back: "It connects derivatives and integrals: if F′ = f, then ∫ₐᵇ f(x)dx = F(b) − F(a)." },
  { id: "card-14", chapter: 14, front: "When is u-substitution worth trying?", back: "When an inside expression and its derivative appear together. Let u equal the inside and replace du as well." },
  { id: "card-15", chapter: 15, front: "What is integration by parts?", back: "∫u dv = uv − ∫v du; it undoes the product rule." },
  { id: "card-16", chapter: 16, front: "How do you start integrating an odd power of sin x times a power of cos x?", back: "Save one sin x, turn the remaining sin²x into 1 − cos²x, then let u = cos x." },
  { id: "card-17", chapter: 17, front: "How do you test an improper integral with an infinite endpoint?", back: "Replace infinity with a finite endpoint, evaluate, and take the limit." },
  { id: "card-18", chapter: 18, front: "How do you find the area between two curves?", back: "Integrate upper curve minus lower curve across the interval; split where their order changes." },
  { id: "card-19", chapter: 19, front: "When does the geometric series a + ar + ar² + … converge?", back: "When |r| < 1; its sum is a/(1 − r)." },
  { id: "card-20", chapter: 20, front: "What does an initial condition do in a differential equation?", back: "It chooses one particular solution from a family of curves by fixing the constant." }
];

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store"
  });
  response.end(body);
}

function inTransaction(action) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

const database = new DatabaseSync(databaseFile);
database.exec("PRAGMA busy_timeout = 5000;");

database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = FULL;
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 24),
    score INTEGER NOT NULL DEFAULT 0 CHECK(score >= 0),
    joined_at TEXT NOT NULL,
    login_name TEXT,
    password_salt BLOB,
    password_hash BLOB
  );
  CREATE TABLE IF NOT EXISTS lesson_completions (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    chapter INTEGER NOT NULL CHECK(chapter BETWEEN 1 AND 20),
    completed_at TEXT NOT NULL,
    PRIMARY KEY (player_id, chapter)
  );
  CREATE TABLE IF NOT EXISTS toolkit_completions (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    module_id TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (player_id, module_id)
  );
  CREATE TABLE IF NOT EXISTS physics_attempts (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL,
    right_count INTEGER NOT NULL DEFAULT 0 CHECK(right_count >= 0),
    wrong_count INTEGER NOT NULL DEFAULT 0 CHECK(wrong_count >= 0),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (player_id, topic_id)
  );
  CREATE TABLE IF NOT EXISTS puzzle_solves (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    challenge_id TEXT NOT NULL,
    solved_at TEXT NOT NULL,
    PRIMARY KEY (player_id, challenge_id)
  );
  CREATE TABLE IF NOT EXISTS learner_notes (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    chapter INTEGER NOT NULL CHECK(chapter BETWEEN 1 AND 20),
    body TEXT NOT NULL CHECK(length(body) <= 5000),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (player_id, chapter)
  );
  CREATE TABLE IF NOT EXISTS flashcard_reviews (
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    card_id TEXT NOT NULL,
    due_at INTEGER NOT NULL,
    interval_days REAL NOT NULL DEFAULT 0,
    repetitions INTEGER NOT NULL DEFAULT 0,
    last_rating TEXT NOT NULL,
    PRIMARY KEY (player_id, card_id)
  );
  CREATE INDEX IF NOT EXISTS lesson_completions_by_player
    ON lesson_completions(player_id);
  CREATE INDEX IF NOT EXISTS puzzle_solves_by_player
    ON puzzle_solves(player_id);
  CREATE INDEX IF NOT EXISTS due_flashcard_reviews
    ON flashcard_reviews(player_id, due_at);
  CREATE TABLE IF NOT EXISTS app_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
`);

for (const [column, type] of [["login_name", "TEXT"], ["password_salt", "BLOB"], ["password_hash", "BLOB"]]) {
  const columns = database.prepare("PRAGMA table_info(players)").all();
  if (!columns.some(item => item.name === column)) database.exec(`ALTER TABLE players ADD COLUMN ${column} ${type}`);
}
database.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS unique_player_login
    ON players(login_name COLLATE NOCASE) WHERE login_name IS NOT NULL;
  CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY,
    player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS auth_sessions_by_player ON auth_sessions(player_id);
`);

const derivePassword = promisify(scrypt);
const sessionLifetime = 30 * 24 * 60 * 60 * 1000;
const cookieName = "fieldnotes_session";
const loginAttempts = new Map();

function checkLoginLimit(request) {
  const ip = request.socket.remoteAddress || "unknown";
  let record = loginAttempts.get(ip);
  if (!record || record.expiresAt <= Date.now()) {
    record = { count: 0, expiresAt: Date.now() + 15 * 60 * 1000 };
    loginAttempts.set(ip, record);
  }
  if (loginAttempts.size > 10_000) {
    for (const [address, attempt] of loginAttempts) {
      if (attempt.expiresAt <= Date.now()) loginAttempts.delete(address);
    }
  }
  if (record.count >= 10) return false;
  return true;
}

function countFailedLogin(request) {
  const ip = request.socket.remoteAddress || "unknown";
  const record = loginAttempts.get(ip);
  if (record) record.count += 1;
}

function clearFailedLogins(request) {
  loginAttempts.delete(request.socket.remoteAddress || "unknown");
}

function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function sessionCookie(token, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function tokenFromRequest(request) {
  const cookies = (request.headers.cookie || "").split(";");
  const sessionCookieValue = cookies.map(item => item.trim()).find(item => item.startsWith(`${cookieName}=`));
  if (sessionCookieValue) {
    try {
      return decodeURIComponent(sessionCookieValue.slice(cookieName.length + 1));
    } catch {
      return "";
    }
  }
  const authorization = request.headers.authorization || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
}

function currentLearner(request) {
  const token = tokenFromRequest(request);
  if (!/^[0-9a-f-]{64}$/i.test(token)) return null;
  const player = database.prepare(`
    SELECT p.id, p.name, p.login_name AS loginName, p.score
    FROM auth_sessions s JOIN players p ON p.id = s.player_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashSessionToken(token), Date.now());
  return player || null;
}

function requireLearner(request, response) {
  const player = currentLearner(request);
  if (!player) sendJson(response, 401, { error: "Sign in or create an account to save progress." });
  return player;
}

function playerSummary(player) {
  return {
    id: player.id,
    name: player.name,
    loginName: player.loginName,
    score: player.score,
    solved: database.prepare("SELECT challenge_id FROM puzzle_solves WHERE player_id = ? ORDER BY solved_at").all(player.id).map(row => row.challenge_id),
    lessons: database.prepare("SELECT chapter FROM lesson_completions WHERE player_id = ? ORDER BY chapter").all(player.id).map(row => row.chapter),
    toolkits: database.prepare("SELECT module_id FROM toolkit_completions WHERE player_id = ? ORDER BY completed_at").all(player.id).map(row => row.module_id),
    physics: Object.fromEntries(database.prepare("SELECT topic_id, right_count, wrong_count FROM physics_attempts WHERE player_id = ?").all(player.id).map(row => [
      row.topic_id,
      { right: row.right_count, wrong: row.wrong_count }
    ]))
  };
}

function createSessionToken(playerId) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + sessionLifetime;
  database.prepare("INSERT INTO auth_sessions (token_hash, player_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(hashSessionToken(token), playerId, expiresAt, new Date().toISOString());
  return token;
}

function setSessionCookie(response, token) {
  response.setHeader("set-cookie", sessionCookie(token, Math.floor(sessionLifetime / 1000)));
}

function clearSession(response, request) {
  const token = tokenFromRequest(request);
  if (/^[0-9a-f-]{64}$/i.test(token)) database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(hashSessionToken(token));
  response.setHeader("set-cookie", sessionCookie("", 0));
}

async function migrateLegacyLeaderboard() {
  const migration = "leaderboard-json-to-sqlite";
  const source = path.join(dataDir, "leaderboard.json");
  if (database.prepare("SELECT 1 FROM app_migrations WHERE name = ?").get(migration)) return;
  let json;
  try {
    json = JSON.parse(await fs.readFile(source, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw new Error(`Could not read the previous leaderboard file: ${error.message}`);
  }

  const insertPlayer = database.prepare(
    "INSERT OR IGNORE INTO players (id, name, score, joined_at) VALUES (?, ?, ?, ?)"
  );
  const insertLesson = database.prepare(
    "INSERT OR IGNORE INTO lesson_completions (player_id, chapter, completed_at) VALUES (?, ?, ?)"
  );
  const insertSolve = database.prepare(
    "INSERT OR IGNORE INTO puzzle_solves (player_id, challenge_id, solved_at) VALUES (?, ?, ?)"
  );
  inTransaction(() => {
    for (const player of Object.values(json.players || {})) {
      if (!player || typeof player.id !== "string" || !/^[0-9a-f-]{36}$/i.test(player.id)
        || typeof player.name !== "string" || !player.name.trim()) continue;
      const solved = Array.isArray(player.solved) ? player.solved.filter(id => challenges.some(challenge => challenge.id === id)) : [];
      const lessons = Array.isArray(player.lessons) ? player.lessons.filter(chapter => Number.isInteger(chapter) && chapter >= 1 && chapter <= 20) : [];
      const score = Math.max(0, Math.min(1_000_000, Number(player.score) || 0));
      const joinedAt = typeof player.joinedAt === "string" ? player.joinedAt : new Date().toISOString();
      insertPlayer.run(player.id, player.name.trim().slice(0, 24) || "Learner", score, joinedAt);
      for (const chapter of lessons) insertLesson.run(player.id, chapter, joinedAt);
      for (const challengeId of solved) insertSolve.run(player.id, challengeId, joinedAt);
    }
    database.prepare("INSERT INTO app_migrations (name, applied_at) VALUES (?, ?)").run(migration, new Date().toISOString());
  });
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", chunk => {
      body += chunk;
      if (body.length > 32_768) {
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        const parsed = JSON.parse(body);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(Object.assign(new Error("Send a JSON object."), { status: 400 }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error("Send a valid JSON request body."), { status: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function cleanAnswer(answer) {
  return answer.toLowerCase().replace(/[−–—]/g, "-").replace(/\s+/g, "").replace(/[π]/g, "pi");
}

function answersMatch(given, accepted) {
  const normalized = cleanAnswer(given);
  return accepted.some(expected => {
    const normalizedExpected = cleanAnswer(expected);
    if (normalized === normalizedExpected) return true;
    const numericAnswer = Number(normalized);
    const numericExpected = Number(normalizedExpected);
    return Number.isFinite(numericAnswer) && Number.isFinite(numericExpected)
      && Math.abs(numericAnswer - numericExpected) < 1e-8;
  });
}

function buildTutorReply(message, chapter) {
  const question = message.toLowerCase();
  if (question.includes("why")) {
    return `Start with the picture in Chapter ${chapter.number}: ${chapter.concept}. Ask what one tiny, concrete example would show you, and only then generalize. For instance, if the idea is a derivative, zoom in on the curve until a small piece looks almost straight. What would the slope of that tiny piece tell you?`;
  }
  if (question.includes("hint") || question.includes("stuck")) {
    return `Try this gentle nudge for Chapter ${chapter.number}: ${chapter.concept}. Name the quantity that changes first, write down what you already know, and connect the two with the chapter's key idea. Which step feels like the first missing one?`;
  }
  return `Let's take this one step at a time. Chapter ${chapter.number} is about ${chapter.concept}. In everyday language: ${chapter.plain}. Try explaining that back in your own words, or tell me the exact step that is confusing you and we'll work through it together.`;
}

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true, aiAvailable: Boolean(process.env.OPENAI_API_KEY), storage: "sqlite" });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/session") {
    const player = currentLearner(request);
    sendJson(response, 200, { user: player ? playerSummary(player) : null });
    return;
  }

  if (request.method === "POST" && ["/api/auth/register", "/api/auth/login"].includes(url.pathname)) {
    if (!checkLoginLimit(request)) {
      response.setHeader("retry-after", "900");
      sendJson(response, 429, { error: "Too many sign-in attempts. Please wait 15 minutes and try again." });
      return;
    }
    const body = await readBody(request);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,23}$/.test(username) || password.length < 12 || password.length > 128) {
      countFailedLogin(request);
      sendJson(response, 400, { error: "Use a 3–24 character username and a password between 12 and 128 characters." });
      return;
    }

    if (url.pathname === "/api/auth/register") {
      const name = typeof body.name === "string" ? body.name.trim() : username;
      const displayName = name || username;
      if (displayName.length > 24) {
        countFailedLogin(request);
        sendJson(response, 400, { error: "Choose a public display name of up to 24 characters." });
        return;
      }
      if (database.prepare("SELECT 1 FROM players WHERE login_name = ? COLLATE NOCASE").get(username)) {
        countFailedLogin(request);
        sendJson(response, 409, { error: "That username is already in use. Try a different one." });
        return;
      }
      const salt = randomBytes(16);
      const passwordHash = await derivePassword(password, salt, 64);
      const id = randomUUID();
      try {
        inTransaction(() => {
          database.prepare(`
            INSERT INTO players (id, name, score, joined_at, login_name, password_salt, password_hash)
            VALUES (?, ?, 0, ?, ?, ?, ?)
          `).run(id, displayName, new Date().toISOString(), username, salt, passwordHash);
        });
      } catch (error) {
        if (error.errcode === 2067) {
          sendJson(response, 409, { error: "That username is already in use. Try a different one." });
          return;
        }
        throw error;
      }
      const token = createSessionToken(id);
      setSessionCookie(response, token);
      clearFailedLogins(request);
      const player = database.prepare("SELECT id, name, login_name AS loginName, score FROM players WHERE id = ?").get(id);
      sendJson(response, 201, { user: playerSummary(player) });
      return;
    }

    const player = database.prepare("SELECT id, name, login_name AS loginName, score, password_salt, password_hash FROM players WHERE login_name = ? COLLATE NOCASE").get(username);
    const salt = player && player.password_salt ? player.password_salt : Buffer.alloc(16);
    const expected = player && player.password_hash ? player.password_hash : Buffer.alloc(64);
    const supplied = await derivePassword(password, salt, 64);
    if (!player || !player.password_hash || !timingSafeEqual(expected, supplied)) {
      countFailedLogin(request);
      sendJson(response, 401, { error: "That username and password do not match." });
      return;
    }
    clearFailedLogins(request);
    setSessionCookie(response, createSessionToken(player.id));
    sendJson(response, 200, { user: playerSummary(player) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    clearSession(response, request);
    sendJson(response, 200, { signedOut: true });
    return;
  }

  if (request.method === "PATCH" && url.pathname === "/api/account/profile") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 24) {
      sendJson(response, 400, { error: "Choose a public display name of up to 24 characters." });
      return;
    }
    database.prepare("UPDATE players SET name = ? WHERE id = ?").run(name, player.id);
    sendJson(response, 200, { user: playerSummary(database.prepare("SELECT id, name, login_name AS loginName, score FROM players WHERE id = ?").get(player.id)) });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/challenges") {
    const chapter = Number(url.searchParams.get("chapter"));
    const selected = chapter ? publicChallenges.filter(item => item.chapter === chapter) : publicChallenges;
    sendJson(response, 200, { challenges: selected });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/player") {
    const player = requireLearner(request, response);
    if (!player) return;
    sendJson(response, 200, {
      player: playerSummary(player)
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/physics/topics") {
      sendJson(response, 200, { topics: physicsCourse.topics });
      return;
  }

  if (request.method === "GET" && url.pathname === "/api/physics/quiz") {
      sendJson(response, 200, { quiz: physicsCourse.quiz });
      return;
  }

  if (request.method === "GET" && url.pathname === "/api/physics/stats") {
      const player = requireLearner(request, response);
      if (!player) return;
      const stats = {};
      for (const row of database.prepare("SELECT topic_id, right_count, wrong_count FROM physics_attempts WHERE player_id = ?").all(player.id)) {
        stats[row.topic_id] = { right: row.right_count, wrong: row.wrong_count };
      }
      sendJson(response, 200, stats);
      return;
  }

  if (request.method === "POST" && url.pathname === "/api/physics/score") {
      const player = requireLearner(request, response);
      if (!player) return;
      const body = await readBody(request);
      const topic = typeof body.topic === "string" ? body.topic : "";
      if (!physicsTopicIds.has(topic) || typeof body.ok !== "boolean") {
        sendJson(response, 400, { error: "Choose a valid physics lab and result." });
        return;
      }
      inTransaction(() => {
        const existing = database.prepare("SELECT right_count, wrong_count FROM physics_attempts WHERE player_id = ? AND topic_id = ?").get(player.id, topic);
        if (existing) {
          database.prepare("UPDATE physics_attempts SET right_count = ?, wrong_count = ?, updated_at = ? WHERE player_id = ? AND topic_id = ?")
            .run(existing.right_count + (body.ok ? 1 : 0), existing.wrong_count + (body.ok ? 0 : 1), new Date().toISOString(), player.id, topic);
        } else {
          database.prepare("INSERT INTO physics_attempts (player_id, topic_id, right_count, wrong_count, updated_at) VALUES (?, ?, ?, ?, ?)")
            .run(player.id, topic, body.ok ? 1 : 0, body.ok ? 0 : 1, new Date().toISOString());
        }
      });
      const stats = {};
      for (const row of database.prepare("SELECT topic_id, right_count, wrong_count FROM physics_attempts WHERE player_id = ?").all(player.id)) {
        stats[row.topic_id] = { right: row.right_count, wrong: row.wrong_count };
      }
      sendJson(response, 200, stats);
      return;
  }

  if (request.method === "DELETE" && url.pathname === "/api/physics/stats") {
      const player = requireLearner(request, response);
      if (!player) return;
      database.prepare("DELETE FROM physics_attempts WHERE player_id = ?").run(player.id);
      sendJson(response, 200, {});
      return;
  }

  if (request.method === "POST" && url.pathname === "/api/toolkit/complete") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const moduleId = typeof body.moduleId === "string" ? body.moduleId : "";
    if (!toolkitModuleIds.has(moduleId)) {
      sendJson(response, 400, { error: "Choose a valid math toolkit training room." });
      return;
    }
    const alreadyCompleted = inTransaction(() => {
      const existing = database.prepare("SELECT 1 FROM toolkit_completions WHERE player_id = ? AND module_id = ?").get(player.id, moduleId);
      if (existing) return true;
      database.prepare("INSERT INTO toolkit_completions (player_id, module_id, completed_at) VALUES (?, ?, ?)")
        .run(player.id, moduleId, new Date().toISOString());
      return false;
    });
    const toolkits = database.prepare("SELECT module_id FROM toolkit_completions WHERE player_id = ? ORDER BY completed_at").all(player.id).map(row => row.module_id);
    sendJson(response, 200, {
      alreadyCompleted,
      points: alreadyCompleted ? 0 : 10,
      toolkitXP: toolkits.length * 10,
      toolkits
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/leaderboard") {
    const players = database.prepare(`
      SELECT p.id, p.name, p.score,
        COUNT(DISTINCT s.challenge_id) AS solved,
        COUNT(DISTINCT l.chapter) AS lessons
      FROM players p
      LEFT JOIN puzzle_solves s ON s.player_id = p.id
      LEFT JOIN lesson_completions l ON l.player_id = p.id
      GROUP BY p.id
      ORDER BY p.score DESC, p.name COLLATE NOCASE ASC
      LIMIT 50
    `).all();
    const totalPlayers = database.prepare("SELECT COUNT(*) AS count FROM players").get().count;
    sendJson(response, 200, { players, totalPlayers });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/notes") {
    const player = requireLearner(request, response);
    if (!player) return;
    const notes = database.prepare("SELECT chapter, body, updated_at AS updatedAt FROM learner_notes WHERE player_id = ? ORDER BY chapter").all(player.id);
    sendJson(response, 200, { notes });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/flashcards") {
    const player = requireLearner(request, response);
    if (!player) return;
    const now = Date.now();
    const reviews = database.prepare("SELECT card_id, due_at, interval_days, repetitions, last_rating FROM flashcard_reviews WHERE player_id = ?").all(player.id);
    const reviewById = new Map(reviews.map(review => [review.card_id, review]));
    const cards = flashcards.map(card => {
      const review = reviewById.get(card.id);
      return {
        ...card,
        dueAt: review ? review.due_at : null,
        intervalDays: review ? review.interval_days : 0,
        repetitions: review ? review.repetitions : 0,
        lastRating: review ? review.last_rating : null,
        due: !review || review.due_at <= now
      };
    }).sort((first, second) => Number(second.due) - Number(first.due) || first.chapter - second.chapter);
    const dueCount = cards.filter(card => card.due).length;
    sendJson(response, 200, { cards, dueCount, total: flashcards.length });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/attempt") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const { challengeId, answer } = body;
    if (typeof answer !== "string" || answer.length > 100 || typeof challengeId !== "string") {
      sendJson(response, 400, { error: "Choose a challenge and enter an answer of up to 100 characters." });
      return;
    }

    const challenge = challenges.find(item => item.id === challengeId);
    if (!challenge) {
      sendJson(response, 404, { error: "That challenge could not be found." });
      return;
    }
    const correct = answersMatch(answer, challenge.answers);
    if (!correct) {
      sendJson(response, 200, { correct: false, points: 0, message: "Not quite. Try a different approach." });
      return;
    }

    const result = inTransaction(() => {
      const insertion = database.prepare("INSERT OR IGNORE INTO puzzle_solves (player_id, challenge_id, solved_at) VALUES (?, ?, ?)").run(player.id, challengeId, new Date().toISOString());
      const alreadySolved = insertion.changes === 0;
      if (!alreadySolved) database.prepare("UPDATE players SET score = score + 25 WHERE id = ?").run(player.id);
      const updatedPlayer = database.prepare("SELECT score FROM players WHERE id = ?").get(player.id);
      const solved = database.prepare("SELECT COUNT(*) AS count FROM puzzle_solves WHERE player_id = ?").get(player.id).count;
      return { correct: true, alreadySolved, points: alreadySolved ? 0 : 25, score: updatedPlayer.score, solved };
    });
    sendJson(response, 200, result);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/lesson") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const { chapter } = body;
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 20) {
      sendJson(response, 400, { error: "Choose a valid chapter." });
      return;
    }
    const result = inTransaction(() => {
      const insertion = database.prepare("INSERT OR IGNORE INTO lesson_completions (player_id, chapter, completed_at) VALUES (?, ?, ?)").run(player.id, chapter, new Date().toISOString());
      const alreadyRead = insertion.changes === 0;
      if (!alreadyRead) database.prepare("UPDATE players SET score = score + 5 WHERE id = ?").run(player.id);
      const updatedPlayer = database.prepare("SELECT score FROM players WHERE id = ?").get(player.id);
      const lessons = database.prepare("SELECT chapter FROM lesson_completions WHERE player_id = ? ORDER BY chapter").all(player.id).map(row => row.chapter);
      return { alreadyRead, points: alreadyRead ? 0 : 5, score: updatedPlayer.score, lessons };
    });
    sendJson(response, 200, result);
    return;
  }

  if (request.method === "PUT" && url.pathname === "/api/notes") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const { chapter, note } = body;
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 20
      || typeof note !== "string" || note.length > 5000) {
      sendJson(response, 400, { error: "Choose a chapter and enter a note of up to 5,000 characters." });
      return;
    }
    const updatedAt = new Date().toISOString();
    inTransaction(() => {
      if (note.trim()) {
        database.prepare(`
          INSERT INTO learner_notes (player_id, chapter, body, updated_at) VALUES (?, ?, ?, ?)
          ON CONFLICT(player_id, chapter) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at
        `).run(player.id, chapter, note, updatedAt);
      } else {
        database.prepare("DELETE FROM learner_notes WHERE player_id = ? AND chapter = ?").run(player.id, chapter);
      }
    });
    sendJson(response, 200, { saved: Boolean(note.trim()), chapter, updatedAt });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/flashcards/review") {
    const player = requireLearner(request, response);
    if (!player) return;
    const body = await readBody(request);
    const { cardId, rating } = body;
    const card = flashcards.find(item => item.id === cardId);
    if (!card || !["again", "hard", "good", "easy"].includes(rating)) {
      sendJson(response, 400, { error: "Choose a card and rate how well you remembered it." });
      return;
    }
    const previous = database.prepare("SELECT interval_days AS intervalDays, repetitions FROM flashcard_reviews WHERE player_id = ? AND card_id = ?").get(player.id, cardId);
    const priorInterval = previous ? previous.intervalDays : 0;
    const repetitions = rating === "again" ? 0 : (previous ? previous.repetitions + 1 : 1);
    const intervalDays = rating === "again" ? 0
      : rating === "hard" ? Math.min(365, Math.max(1, priorInterval * 1.2))
      : rating === "easy" ? Math.min(365, priorInterval ? Math.ceil(priorInterval * 3.5) : 4)
      : Math.min(365, priorInterval ? Math.ceil(priorInterval * 2.5) : 1);
    const delayMs = rating === "again" ? 10 * 60 * 1000 : intervalDays * 24 * 60 * 60 * 1000;
    const dueAt = Date.now() + delayMs;
    inTransaction(() => {
      database.prepare(`
        INSERT INTO flashcard_reviews (player_id, card_id, due_at, interval_days, repetitions, last_rating)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(player_id, card_id) DO UPDATE SET
          due_at = excluded.due_at, interval_days = excluded.interval_days,
          repetitions = excluded.repetitions, last_rating = excluded.last_rating
      `).run(player.id, cardId, dueAt, intervalDays, repetitions, rating);
    });
    const dueCount = flashcards.length - database.prepare("SELECT COUNT(*) AS count FROM flashcard_reviews WHERE player_id = ? AND due_at > ?").get(player.id, Date.now()).count;
    sendJson(response, 200, { cardId, rating, dueAt, intervalDays, dueCount, repetitions });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/tutor") {
    const body = await readBody(request);
    if (typeof body.message !== "string" || !body.message.trim() || body.message.length > 1200) {
      sendJson(response, 400, { error: "Write a question of up to 1,200 characters." });
      return;
    }
    const chapter = body.chapter && typeof body.chapter === "object"
      ? {
          number: Math.max(1, Math.min(20, Number(body.chapter.number) || 1)),
          concept: String(body.chapter.concept || "calculus").slice(0, 120),
          plain: String(body.chapter.plain || "one small idea at a time").slice(0, 500)
        }
      : { number: 1, concept: "calculus", plain: "small changes build into big ideas" };
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      sendJson(response, 200, { mode: "guided", reply: buildTutorReply(body.message.trim(), chapter) });
      return;
    }

    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a patient, encouraging mathematics tutor teaching JEE Main and Advanced calculus. The learner may be in grade 6 or 7, so explain unfamiliar words simply, build up one step at a time, use concrete examples and small equations, and show how formulas are derived. Never give a puzzle's final answer immediately: ask a guiding question first. Keep the reply under 180 words. Current chapter ${chapter.number}: ${chapter.concept}. Plain explanation: ${chapter.plain}`
          },
          { role: "user", content: body.message.trim() }
        ],
        temperature: 0.7,
        max_tokens: 320
      })
    });
    const payload = await upstream.json();
    if (!upstream.ok) {
      sendJson(response, 502, { error: payload.error && payload.error.message ? payload.error.message : "The AI tutor is temporarily unavailable." });
      return;
    }
    const reply = payload.choices && payload.choices[0] && payload.choices[0].message
      ? payload.choices[0].message.content
      : "";
    if (!reply) {
      sendJson(response, 502, { error: "The AI tutor returned an empty response." });
      return;
    }
    sendJson(response, 200, { mode: "ai", reply });
    return;
  }

  sendJson(response, 404, { error: "API endpoint not found." });
}

async function serveFile(request, response, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendJson(response, 400, { error: "Invalid URL path." });
    return;
  }
  const relativePath = pathname === "/" ? "public/index.html" : `public${pathname}`;
  const resolvedPath = path.resolve(root, relativePath);
  if (!resolvedPath.startsWith(`${path.join(root, "public")}${path.sep}`)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }
  try {
    const contents = await fs.readFile(resolvedPath);
    response.writeHead(200, {
      "content-type": mimeTypes[path.extname(resolvedPath)] || "application/octet-stream",
      "content-length": contents.length,
      "cache-control": "no-cache",
      "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://trigo-aarush.netlify.app https://tanush-saha.github.io; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-src 'self' https://trigo-aarush.netlify.app https://tanush-saha.github.io; frame-ancestors 'self'",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-content-type-options": "nosniff",
      ...(process.env.NODE_ENV === "production" ? { "strict-transport-security": "max-age=31536000; includeSubDomains" } : {})
    });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendJson(response, 404, { error: "Page not found." });
      return;
    }
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    await serveFile(request, response, url);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) sendJson(response, error.status || 500, { error: error.status ? error.message : "The server could not complete this request." });
    else response.destroy(error);
  }
});

database.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").run(Date.now());
const sessionCleanup = setInterval(() => {
  database.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").run(Date.now());
}, 24 * 60 * 60 * 1000);
sessionCleanup.unref();

async function start() {
  await migrateLegacyLeaderboard();
  server.listen(port, host, () => {
    console.log(`CALCulator is ready at http://${host}:${port}`);
    console.log(`SQLite course data is stored on this server in ${path.relative(root, databaseFile)}.`);
    console.log(process.env.OPENAI_API_KEY ? "AI tutor: enabled." : "AI tutor: guided mode (set OPENAI_API_KEY for AI chat).");
  });
}

start().catch(error => {
  console.error("Could not prepare the course database.", error);
  process.exitCode = 1;
});
