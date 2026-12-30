"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.codeEmail = codeEmail;
const env_1 = require("../config/env");
const escapeHtml_1 = require("./escapeHtml");
// Hex versions of the site palette (email apps can't read oklch or CSS variables)
const L = {
    bg: "#fdfaf4", card: "#ffffff", text: "#1b110c", muted: "#76655d", primary: "#401e15",
    primaryText: "#fcf8f1", sand: "#f2dec1", accent: "#ed946c", border: "#e0d6ca",
};
const COPY = {
    verify: {
        subject: "Your Mini Social verification code",
        heading: "Verify your email",
        intro: "Welcome to Mini Social! Enter this code to finish setting up your account.",
        button: "Open Mini Social",
        path: "/verify",
        footnote: "If you didn't create an account, you can safely ignore this email.",
    },
    reset: {
        subject: "Your Mini Social password reset code",
        heading: "Reset your password",
        intro: "Use this code to choose a new password for your account.",
        button: "Reset my password",
        path: "/forgot-password",
        footnote: "If you didn't ask to reset your password, you can ignore this email. Your password won't change unless this code is used.",
    },
};
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace";
function codeEmail(type, code, minutes) {
    const copy = COPY[type];
    const base = env_1.env.CLIENT_URL.replace(/\/$/, "");
    const url = `${base}${copy.path}`;
    const expires = `This code expires in ${minutes} minutes.`;
    const text = [
        copy.heading,
        "",
        copy.intro,
        "",
        `Your code: ${code}`,
        expires,
        "",
        `${copy.button}: ${url}`,
        "",
        copy.footnote,
        "",
        "Mini Social",
    ].join("\n");
    // Every value that goes into the HTML is escaped, as with the share pages
    const h = {
        heading: (0, escapeHtml_1.escapeHtml)(copy.heading),
        intro: (0, escapeHtml_1.escapeHtml)(copy.intro),
        button: (0, escapeHtml_1.escapeHtml)(copy.button),
        footnote: (0, escapeHtml_1.escapeHtml)(copy.footnote),
        code: (0, escapeHtml_1.escapeHtml)(code),
        expires: (0, escapeHtml_1.escapeHtml)(expires),
        url: (0, escapeHtml_1.escapeHtml)(url),
        base: (0, escapeHtml_1.escapeHtml)(base),
        preheader: (0, escapeHtml_1.escapeHtml)(`Your code is ${code}. It expires in ${minutes} minutes.`),
    };
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${(0, escapeHtml_1.escapeHtml)(copy.subject)}</title>
<style>
  @media (prefers-color-scheme: dark) {
    .bg-page { background-color: #160d0a !important; }
    .bg-card { background-color: #201410 !important; border-color: #3b302d !important; }
    .text-main { color: #f2eade !important; }
    .text-muted { color: #a39688 !important; }
    .code-box { background-color: #3b251e !important; }
    .code-text { color: #ea9d61 !important; }
    .btn-cell { background-color: #ea9d61 !important; }
    .btn-link { color: #22110d !important; }
    .divider { border-top-color: #3b302d !important; }
  }
</style>
</head>
<body class="bg-page" style="margin:0;padding:0;background-color:${L.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${h.preheader}</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" style="background-color:${L.bg};">
<tr><td align="center" style="padding:32px 16px;">

  <table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" class="bg-card"
         style="width:100%;max-width:480px;background-color:${L.card};border:1px solid ${L.border};border-radius:16px;">

    <tr><td style="height:6px;line-height:6px;font-size:0;background-color:${L.accent};border-radius:16px 16px 0 0;">&nbsp;</td></tr>

    <tr><td style="padding:28px 32px 0 32px;">
      <span class="text-main" style="font-family:${SERIF};font-size:20px;font-weight:bold;color:${L.primary};">Mini Social</span>
    </td></tr>

    <tr><td style="padding:20px 32px 0 32px;">
      <h1 class="text-main" style="margin:0;font-family:${SERIF};font-size:26px;line-height:32px;font-weight:bold;color:${L.text};">${h.heading}</h1>
    </td></tr>

    <tr><td style="padding:12px 32px 0 32px;">
      <p class="text-main" style="margin:0;font-family:${SANS};font-size:15px;line-height:24px;color:${L.text};">${h.intro}</p>
    </td></tr>

    <tr><td style="padding:24px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td align="center" class="code-box" style="background-color:${L.sand};border-radius:12px;padding:20px 12px;">
        <span class="code-text" style="font-family:${MONO};font-size:34px;line-height:40px;font-weight:bold;letter-spacing:10px;padding-left:10px;color:${L.primary};">${h.code}</span>
      </td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:12px 32px 0 32px;" align="center">
      <p class="text-muted" style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${L.muted};">${h.expires}</p>
    </td></tr>

    <tr><td align="center" style="padding:24px 32px 0 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr><td class="btn-cell" bgcolor="${L.primary}" style="background-color:${L.primary};border-radius:999px;">
        <a href="${h.url}" class="btn-link" style="display:inline-block;padding:12px 28px;font-family:${SANS};font-size:15px;font-weight:600;color:${L.primaryText};text-decoration:none;">${h.button}</a>
      </td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:28px 32px 0 32px;">
      <div class="divider" style="border-top:1px solid ${L.border};font-size:0;line-height:0;">&nbsp;</div>
    </td></tr>

    <tr><td style="padding:16px 32px 28px 32px;">
      <p class="text-muted" style="margin:0 0 12px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${L.muted};">${h.footnote}</p>
      <p class="text-muted" style="margin:0;font-family:${SANS};font-size:12px;line-height:18px;color:${L.muted};">Mini Social &middot; <a href="${h.base}" class="text-muted" style="color:${L.muted};text-decoration:underline;">${h.base.replace(/^https?:\/\//, "")}</a></p>
    </td></tr>

  </table>

</td></tr>
</table>
</body>
</html>`;
    return { subject: copy.subject, text, html };
}
