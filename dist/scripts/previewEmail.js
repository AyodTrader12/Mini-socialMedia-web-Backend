"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const emailTemplate_1 = require("../utils/emailTemplate");
(0, fs_1.mkdirSync)(".email-preview", { recursive: true });
for (const type of ["verify", "reset"]) {
    const mail = (0, emailTemplate_1.codeEmail)(type, "482917", 10);
    (0, fs_1.writeFileSync)(`.email-preview/${type}.html`, mail.html);
}
console.log("Open .email-preview/verify.html and .email-preview/reset.html in your browser");
