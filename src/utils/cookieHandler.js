const setCookie = (res, token) => {
  res.cookie("auth_token", token, {
    httpOnly: true,
    secure: true, // 👈 hamesha true (SameSite=None ke sath Secure mandatory hai)
    sameSite: "none", // 👈 lax se none
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

module.exports = { setCookie };
