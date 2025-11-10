const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const bodyParser = require("body-parser");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");

const app = express();
const db = new sqlite3.Database("./database.sqlite");

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.set("view engine", "ejs");

app.use(
  session({
    secret: "threadly-secret",
    resave: false,
    saveUninitialized: false,
  })
);

// ===== DB初期化 =====
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS threads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id INTEGER,
    user_id INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// ===== ログイン状態確認 =====
function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect("/login");
  next();
}

// ===== トップページ =====
app.get("/", (req, res) => {
  db.all("SELECT threads.*, users.username FROM threads LEFT JOIN users ON threads.user_id = users.id ORDER BY created_at DESC", (err, threads) => {
    if (err) throw err;
    res.render("index", { threads, user: req.session.username });
  });
});

// ===== 登録 =====
app.get("/register", (req, res) => res.render("register", { error: null }));

app.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username.trim() || !password.trim()) {
    return res.render("register", { error: "名前とパスワードを入力してください" });
  }
  const hash = bcrypt.hashSync(password, 10);
  db.run("INSERT INTO users (username, password) VALUES (?, ?)", [username, hash], (err) => {
    if (err) return res.render("register", { error: "この名前はすでに使われています" });
    res.redirect("/login");
  });
});

// ===== ログイン =====
app.get("/login", (req, res) => res.render("login", { error: null }));

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  db.get("SELECT * FROM users WHERE username = ?", [username], (err, user) => {
    if (err || !user) return res.render("login", { error: "ユーザーが見つかりません" });
    if (!bcrypt.compareSync(password, user.password))
      return res.render("login", { error: "パスワードが違います" });
    req.session.userId = user.id;
    req.session.username = user.username;
    res.redirect("/");
  });
});

// ===== ログアウト =====
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// ===== スレ作成 =====
app.post("/create", requireLogin, (req, res) => {
  const title = req.body.title.trim();
  if (!title) return res.redirect("/");
  db.run("INSERT INTO threads (title, user_id) VALUES (?, ?)", [title, req.session.userId], (err) => {
    if (err) throw err;
    res.redirect("/");
  });
});

// ===== スレ表示 =====
app.get("/thread/:id", (req, res) => {
  const id = req.params.id;
  db.get("SELECT threads.*, users.username FROM threads LEFT JOIN users ON threads.user_id = users.id WHERE threads.id = ?", [id], (err, thread) => {
    if (!thread) return res.redirect("/");
    db.all(
      "SELECT posts.*, users.username FROM posts LEFT JOIN users ON posts.user_id = users.id WHERE thread_id = ? ORDER BY created_at ASC",
      [id],
      (err, posts) => {
        res.render("thread", { thread, posts, user: req.session.username });
      }
    );
  });
});

// ===== 投稿 =====
app.post("/thread/:id/post", requireLogin, (req, res) => {
  const content = req.body.content.trim();
  if (!content) return res.redirect(`/thread/${req.params.id}`);
  db.run("INSERT INTO posts (thread_id, user_id, content) VALUES (?, ?, ?)", [req.params.id, req.session.userId, content], (err) => {
    if (err) throw err;
    res.redirect(`/thread/${req.params.id}`);
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Threadly running at http://localhost:${PORT}`));
