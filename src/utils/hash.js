const Hash = require("bcryptjs");
const crypto = require("crypto");

const sha256 = (token) =>
  crypto.createHash("sha256").update(token).digest("base64url");

const randomSha256 = (randomByteLength) => {
  const token = crypto.randomBytes(randomByteLength).toString("hex");
  return {
    token,
    hashedToken: sha256(token),
  };
};

const hash = async (stuff) => {
  return await Hash.hash(stuff, 10);
};

const compare = async (plain_stuff, hashed_stuff) => {
  return await Hash.compare(plain_stuff, hashed_stuff);
};

module.exports = { hash, compare, randomSha256, sha256 };
