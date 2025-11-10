const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");
const session = require("express-session");

const app = express();

// 設定
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(bodyParser.urlencoded({ extended: true }));

// セッション設定
app.use(
  session({
    secret: "secret-key",
    resave: false,
    saveUninitialized: true,
  })
);

// ダミーデータ（ユーザー管理）
let users = [];

// ホームページ
app.get("/", (req, res) => {
  res.render("index", { user: req.session.user || null });
});

// 登録ページ
app.get("/register", (req, res) => {
  res.render("register", { user: req.session.user || null });
});

app.post("/register", (req, res) => {
  const { username } = req.body;
  if (!username) {
    return res.send("名前を入力してください");
  }
  users.push({ name: username });
  req.session.user = { name: username };
  res.redirect("/");
});

// ログインページ
app.get("/login", (req, res) => {
  res.render("login", { user: req.session.user || null });
});

app.post("/login", (req, res) => {
  const { username } = req.body;
  const user = users.find((u) => u.name === username);
  if (!user) return res.send("ユーザーが見つかりません");
  req.session.user = user;
  res.redirect("/");
});

// ログアウト
app.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

// スレッドページ
app.get("/thread", (req, res) => {
  res.render("thread", { user: req.session.user || null });
});

// サーバー起動
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));

