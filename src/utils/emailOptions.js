const { validateField } = require("../validators/fieldValidation");
const { appError } = require("./responses");
const axios = require("axios");

const mail = async (to, subject, htmlContent) => {
  try {
    await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: { email: "papeselorg@gmail.com", name: "Papesel" },
        to: [{ email: to }],
        subject,
        htmlContent,
      },
      {
        headers: {
          "api-key": process.env.BREVO_API_KEY,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (err) {
    console.log("BREVO:", err.response?.status, err.response?.data);
    throw err;
  }
};

const verifyEmail = (email) => {
  validateField(email, "email is required");
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const isValidEmail = emailRegex.test(email);
  if (!isValidEmail) {
    throw new appError(400, "invalid email");
  }
};

const verificationEmail = (name, link) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Verify your Papesel account </title>
</head>

<body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;">

<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:40px 15px;background:#f4f7fb;">
<tr>
<td align="center">

<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e6e6e6;overflow:hidden;">

<tr>
<td align="center" style="background:#111827;padding:28px;">
<a href= ${process.env.FRONTEND_BASE_URL} style="text-decoration:none;color:#ffffff;font-size:30px;font-weight:bold;">
Papesel
</a>
</td>
</tr>

<tr>
<td style="padding:40px;color:#333333;">

<p style="margin:0;font-size:16px;">
Hello <strong>${name}</strong>,
</p>

<p style="margin:24px 0;font-size:16px;line-height:1.8;">
We received a request to sign in to your <strong>Papesel</strong> account.
Click on the link below to continue.
</p>

<div style="text-align:center;margin:35px 0;">
<div style="display:inline-block;padding:18px 40px;border:2px dashed #d6d6d6;border-radius:10px;background:#fafafa;font-size:34px;font-weight:bold;letter-spacing:8px;color:#111827;">
${link}
</div>
</div>

<p style="font-size:15px;line-height:1.8;">
This link is valid for a short time only.
Please use it before it expires.
</p>

<p style="font-size:15px;line-height:1.8;">
<b>Never share this link with anyone.</b>
</p>

<p style="font-size:15px;line-height:1.8;">
If you didn't request this link , you can safely ignore this email.
Your account remains secure.
</p>

</td>
</tr>

<tr>
<td style="padding:25px;background:#fafafa;border-top:1px solid #ececec;text-align:center;font-size:13px;color:#777777;">
This is an automated email. Please do not reply.<br><br>
© ${new Date().getFullYear()} Papesel. All rights reserved.
</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
`;
};

const passwordLinkEmail = ({ name, link, title, description, buttonText }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Papesel</title>
</head>

<body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;">

<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:40px 15px;background:#f4f7fb;">
<tr>
<td align="center">

<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e6e6e6;overflow:hidden;">

<tr>
<td align="center" style="background:#111827;padding:28px;">
<a href= ${process.env.FRONTEND_BASE_URL} style="text-decoration:none;color:#ffffff;font-size:30px;font-weight:bold;">
Papesel
</a>
</td>
</tr>

<tr>
<td style="padding:40px;color:#333333;">

<p style="margin:0;font-size:16px;">
Hello <strong>${name}</strong>,
</p>

<h2 style="margin:28px 0 18px;color:#111827;font-size:24px;">
${title}
</h2>

<p style="font-size:16px;line-height:1.8;">
${description}
</p>

<div style="text-align:center;margin:40px 0;">

<a href="${link}"
style="
display:inline-block;
padding:16px 38px;
background:#111827;
color:#ffffff;
text-decoration:none;
border-radius:8px;
font-size:16px;
font-weight:bold;">
${buttonText}
</a>

</div>

<p style="font-size:15px;line-height:1.8;">
If the button doesn't work, copy and paste the following link into your browser:
</p>

<p style="word-break:break-all;font-size:14px;color:#2563eb;">
${link}
</p>

<p style="font-size:15px;line-height:1.8;">
If you weren't expecting this email, you can safely ignore it.
</p>

</td>
</tr>

<tr>
<td style="padding:25px;background:#fafafa;border-top:1px solid #ececec;text-align:center;font-size:13px;color:#777777;">
This is an automated email. Please do not reply.<br><br>
© ${new Date().getFullYear()} Papesel. All rights reserved.
</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
`;
};

module.exports = { passwordLinkEmail, verificationEmail, mail, verifyEmail };
