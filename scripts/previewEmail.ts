import { mkdirSync, writeFileSync } from "fs";
import { codeEmail } from "../utils/emailTemplate";

mkdirSync(".email-preview", { recursive: true });

for (const type of ["verify", "reset"] as const) {
  const mail = codeEmail(type, "482917", 10);
  writeFileSync(`.email-preview/${type}.html`, mail.html);
}

console.log("Open .email-preview/verify.html and .email-preview/reset.html in your browser");