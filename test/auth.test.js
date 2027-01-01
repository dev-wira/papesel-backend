require("dotenv").config();
const test = require("node:test");
const assert = require("node:assert");

// mail ko fake karo (app require hone se PEHLE)
const emails = require("../src/utils/emailOptions");
let lastHtml = "";
emails.mail = async (to, subject, html) => {
  lastHtml = html;
};

const app = require("../src/app");
const { prisma } = require("../src/configs/db");

const email = `test${Date.now()}@example.com`;
const password = "Test@1234";
const newPassword = "New@1234";
let server, base;

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: res.headers.get("set-cookie") };
};

const tokenFromMail = () => lastHtml.match(/\/([a-f0-9]{64})/)[1];

test.before(() => {
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

test.after(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
  server.close();
});

test("auth flow", async (t) => {
  let token;

  await t.test("signup link bhejta hai", async () => {
    const r = await call("POST", "/user/signup", {
      name: "Tester",
      email,
      password,
    });
    assert.ok(r.status < 300, JSON.stringify(r.data));
    token = tokenFromMail();
  });

  await t.test("verify se cookie milti hai", async () => {
    const r = await call("POST", `/user/verify/${token}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    assert.match(r.cookie ?? "", /=ey/);
  });

  await t.test("wahi link dobara nahi chalta", async () => {
    const r = await call("POST", `/user/verify/${token}`);
    assert.strictEqual(r.status, 400);
  });

  await t.test("login", async () => {
    const r = await call("POST", "/user/login", { email, password });
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  });

  await t.test("forgot + reset password", async () => {
    const f = await call("POST", "/user/forgot-password", { email });
    assert.strictEqual(f.status, 200, JSON.stringify(f.data));
    const r = await call("PATCH", `/user/update-password/${tokenFromMail()}`, {
      password: newPassword,
    });
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    const l = await call("POST", "/user/login", {
      email,
      password: newPassword,
    });
    assert.strictEqual(l.status, 200, JSON.stringify(l.data));
  });
});
