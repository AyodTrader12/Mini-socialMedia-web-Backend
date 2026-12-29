"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const env_1 = require("../config/env");
const AppError_1 = require("../config/AppError");
/** Turns `Mini Social <me@mail.com>` into { name, email } for Brevo. */
function parseFrom(from) {
    const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
    if (!match)
        return { email: from.trim() };
    return { name: match[1].replace(/^"|"$/g, "") || undefined, email: match[2] };
}
const SEND_FAILED = new AppError_1.AppError(502, "We couldn't send the email. Please try again in a moment.");
function sendViaBrevo(to, subject, text) {
    return __awaiter(this, void 0, void 0, function* () {
        let res;
        try {
            res = yield fetch("https://api.brevo.com/v3/smtp/email", {
                method: "POST",
                headers: {
                    "api-key": env_1.env.BREVO_API_KEY,
                    "content-type": "application/json",
                    accept: "application/json",
                },
                body: JSON.stringify({
                    sender: parseFrom(env_1.env.EMAIL_FROM),
                    to: [{ email: to }],
                    subject,
                    textContent: text,
                }),
                signal: AbortSignal.timeout(10000), // never hang a request on a slow provider
            });
        }
        catch (err) {
            console.error("Brevo request failed:", err);
            throw SEND_FAILED;
        }
        if (!res.ok) {
            // The details go to your logs only. The user gets the generic message.
            console.error(`Brevo API error ${res.status}:`, yield res.text());
            throw SEND_FAILED;
        }
    });
}
function sendEmail(to, subject, text) {
    return __awaiter(this, void 0, void 0, function* () {
        if (env_1.env.BREVO_API_KEY) {
            yield sendViaBrevo(to, subject, text);
            return;
        }
        // Development without a key: print the email so you can copy the code
        console.log(`\n📧 [DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
    });
}
