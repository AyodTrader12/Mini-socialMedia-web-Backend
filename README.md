# Mini Social API

The backend for a small social media app. Users can post text, images or a video, like, comment, save posts, share them and get notified about likes and comments. Admins can manage users.

Built with **Node.js, Express 5, TypeScript, MongoDB (Mongoose), Cloudinary and Brevo (email)**.

---

## Contents

1. [Features](#features)
2. [Quick start](#quick-start)
3. [Environment variables](#environment-variables)
4. [Scripts](#scripts)
5. [Project structure](#project-structure)
6. [How the API works](#how-the-api-works)
7. [Endpoints](#endpoints)
   - [Auth](#auth)
   - [Users](#users)
   - [Posts](#posts)
   - [Likes](#likes)
   - [Bookmarks](#bookmarks)
   - [Comments](#comments)
   - [Notifications](#notifications)
   - [Sharing](#sharing)
   - [Admin](#admin)
8. [Data shapes](#data-shapes)
9. [Limits and rate limiting](#limits-and-rate-limiting)
10. [Errors](#errors)
11. [Security notes](#security-notes)
12. [Known limitations](#known-limitations)

---

## Features

- **Accounts:** register and log in with email and password, or with Google
- **Email verification** with a 6-digit code, plus forgot, reset and change password
- **Profiles:** username, name, bio and avatar upload
- **Posts:** text only, up to 10 images, or one video, with edit (caption only) and delete
- **Feed** with cursor-based infinite scroll
- **Likes, comments and bookmarks** (saved posts)
- **Notifications** when someone likes or comments on your post (the client polls for them)
- **Branded HTML emails** for verification and password-reset codes, sent through Brevo
- **Public share links** that open for people without an account, with link previews for WhatsApp, X and others
- **Admin side:** statistics, user list, verify, suspend, promote and delete users
- **Rate limiting**, request validation and a central error handler

---

## Quick start

**You need:** Node.js 20+, a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, a free [Cloudinary](https://cloudinary.com) account and a [Google OAuth Client ID](https://console.cloud.google.com/apis/credentials) (Web application type). A free [Brevo](https://www.brevo.com) account is only needed once you want real emails (production).

```bash
git clone <your-repo-url>
cd mini-social/server
npm install
cp .env.example .env      # then fill in the values (see below)
npm run dev
```

The server starts on `http://localhost:5000`. Check it with:

```bash
curl http://localhost:5000/health
# {"status":"ok"}
```

**Development tips**

- Without `BREVO_API_KEY`, emails are **printed in the terminal** instead of sent. Copy verification and reset codes from there.
- `npm run email-preview` writes the email designs to `.email-preview/` so you can open them in a browser.
- `npm run seed` fills the database with 20 demo users and 100 posts so you have something to scroll.
- Create your first admin with `npm run make-admin -- you@example.com` (register that account first).

---

## Environment variables

The app validates these on startup and refuses to run if one is missing or invalid.

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | No | `development` (default), `production` or `test` |
| `PORT` | No | Port to listen on. Default `5000` |
| `MONGO_URI` | **Yes** | MongoDB connection string. Include the database name, e.g. `...mongodb.net/mini-social?...` |
| `CLIENT_URL` | No | Your frontend URL, used for CORS and share links. Default `http://localhost:5173`. No trailing slash |
| `JWT_SECRET` | **Yes** | At least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN_DAYS` | No | Token lifetime. Default `7` |
| `CLOUDINARY_CLOUD_NAME` | **Yes** | From your Cloudinary dashboard |
| `CLOUDINARY_API_KEY` | **Yes** | From your Cloudinary dashboard |
| `CLOUDINARY_API_SECRET` | **Yes** | From your Cloudinary dashboard. Keep it secret |
| `GOOGLE_CLIENT_ID` | **Yes** | The same Client ID your frontend uses for Google sign-in |
| `BREVO_API_KEY` | Dev: No. **Production: Yes** | A Brevo **API key** (not an SMTP key). If empty in development, emails are printed to the terminal. The server refuses to start in production without it |
| `EMAIL_FROM` | No | Sender, as `Name <email>`. Default `Mini Social <no-reply@minisocial.dev>`. In production use an address you've verified as a sender in Brevo |
| `RATE_LIMIT_DISABLED` | No | Set to `true` only for load testing. Default `false` |

Never commit your `.env` file.

> **Why Brevo's HTTP API and not SMTP?** Free hosting such as Render blocks outgoing SMTP ports (25, 465, 587). Brevo's API goes over HTTPS, so it works everywhere. Brevo's free plan allows 300 emails per day and adds a small "Sent with Brevo" footer.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-restart (TypeScript runs directly) |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled app (production) |
| `npm run seed` | Create 20 demo users, 100 posts, likes, comments and bookmarks. Demo logins: `seed1@example.com` to `seed20@example.com`, password `password123`. Refuses to run in production |
| `npm run make-admin -- <email>` | Make an existing user an admin |
| `npm run email-preview` | Write the verification and reset emails to `.email-preview/*.html` to look at in a browser |
| `npm run recount` | Rebuild every post's `likesCount` and `commentsCount` from the real data (use it if the counters ever drift) |

---

## Project structure

```
server/src/
├── config/        env (validated settings), db, cloudinary, limits (shared size and length limits)
├── controllers/   auth, user, admin, post, like, bookmark, comment, share, notification
├── middleware/    authenticate, optionalAuth, requireVerified, requireAdmin,
│                  validate, upload (multer), rateLimit, errorHandler
├── models/        User, Otp, Post, Like, Bookmark, Comment, Notification
├── routes/        auth, user, admin, post, comment, notification, share
├── scripts/       makeAdmin, seed, recount, previewEmail
├── services/      otp, upload (Cloudinary), post, google, notification
├── types/         express.d.ts (adds req.userId and req.userRole)
├── utils/         AppError, jwt, mailer (Brevo), emailTemplates, serializers, cursor, escapeRegex, escapeHtml
├── validators/    Zod schemas for auth, user, admin, post, comment
├── app.ts         builds the Express app (middleware and routes)
└── server.ts      connects to the database, then starts listening
```

A request flows like this:

```
route → rate limiter → authenticate → validate (Zod) → controller → model → MongoDB
                                                           ↓ (any error)
                                                      errorHandler → JSON response
```

---

## How the API works

**Base URL:** `http://localhost:5000/api` (the examples below leave out the `/api` prefix only in the "Path" column when it's obvious; every path starts with `/api` unless stated).

**Format:** requests and responses are JSON, except uploads, which are `multipart/form-data`.

**Authentication:** log in or register to receive a token, then send it on protected requests:

```
Authorization: Bearer <token>
```

**Access levels used in the endpoint tables:**

| Level | Meaning |
|---|---|
| **Public** | Anyone, no token needed |
| **Optional** | Works without a token. With one, the response includes your personal flags (`likedByMe`, `bookmarkedByMe`) |
| **Login** | A valid token is required |
| **Verified** | A valid token and a verified email are required |
| **Admin** | A valid token and the `admin` role are required |

Suspended users are rejected on every request, immediately. The role and suspension status are checked in the database on each request, not stored in the token.

**Pagination**

- **Cursor-based** (posts, saved posts, comments): send `?limit=10&cursor=<nextCursor>`. The response includes `nextCursor`, which is `null` on the last page. Treat the cursor as an opaque string.
- **Page-based** (user lists): send `?page=1&limit=20`. The response includes `page`, `limit`, `total` and `totalPages`.

---

## Endpoints

### Auth

| Method | Path | Access | Body | Description |
|---|---|---|---|---|
| POST | `/auth/register` | Public | `username`, `email`, `password` | Create an account and sign in. A 6-digit code is emailed |
| POST | `/auth/login` | Public | `email`, `password` | Log in |
| POST | `/auth/google` | Public | `idToken` | Sign up **or** log in with Google (one endpoint for both) |
| GET | `/auth/me` | Login | | The current user |
| POST | `/auth/verify-account` | Login | `otp` | Verify your email with the 6-digit code |
| POST | `/auth/resend-otp` | Login | | Send a new code (60 second cooldown) |
| POST | `/auth/forgot-password` | Public | `email` | Email a reset code. Always answers the same, whether or not the email exists |
| POST | `/auth/reset-password` | Public | `email`, `otp`, `newPassword` | Set a new password using the code |
| POST | `/auth/change-password` | Login | `currentPassword`, `newPassword` | Change your password |

**Rules**

- `username`: 3 to 20 characters, letters, numbers and underscores only (stored lowercase)
- `password`: 8 to 72 characters
- `otp`: exactly 6 digits, valid for 10 minutes, at most 5 attempts per code

**Example: register**

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"ada_dev","email":"ada@mail.com","password":"password123"}'
```

```json
{
  "user": {
    "id": "665f1c...",
    "username": "ada_dev",
    "fullName": null,
    "bio": "",
    "avatar": null,
    "createdAt": "2026-01-10T09:30:00.000Z",
    "email": "ada@mail.com",
    "isVerified": false,
    "role": "user"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Notes**

- Google users are verified automatically and get a generated username (like `ada_lovelace4821`). If the Google email already belongs to an account, the two are linked.
- A Google user has no password until they use forgot-password. `change-password` returns a clear error for them until then.
- `/auth/google` returns `201` for a brand new user and `200` for an existing one.

---

### Users

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/users?q=&page=&limit=` | Login | List users. `q` matches the start of a username. `limit` max 50 |
| GET | `/users/:username` | Login | A public profile |
| GET | `/users/:username/posts` | Login | That user's posts (cursor-paginated) |
| PATCH | `/users/me` | Login | Update `username`, `fullName` and/or `bio` (at least one) |
| PUT | `/users/me/avatar` | Login | Upload an avatar (`multipart/form-data`, field name `avatar`) |
| DELETE | `/users/me/avatar` | Login | Remove your avatar |

**Rules:** `fullName` max 50 characters, `bio` max 160. Avatars are JPG, PNG or WebP up to 5MB, and are cropped to 400×400. Public profiles never include the email address.

```bash
curl -X PUT http://localhost:5000/api/users/me/avatar \
  -H "Authorization: Bearer <token>" \
  -F "avatar=@./photo.jpg"
```

---

### Posts

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/posts?limit=&cursor=` | Login | The feed, newest first (`limit` max 30) |
| GET | `/posts/saved?limit=&cursor=` | Login | Your saved posts, most recently saved first |
| GET | `/posts/:id` | **Optional** | A single post. Works for people without an account, so shared links open |
| POST | `/posts` | Verified | Create a post |
| PATCH | `/posts/:id` | Verified | Edit the caption. **Author only** |
| DELETE | `/posts/:id` | Login | Delete a post. Author or admin |

**Creating a post**

A post needs a **caption, or media, or both**. Media is **either up to 10 images or exactly one video**, never a mix.

- Text only: send JSON, `{ "caption": "Hello world" }`
- With media: send `multipart/form-data` with an optional `caption` field and one or more files, all named `media`

```bash
curl -X POST http://localhost:5000/api/posts \
  -H "Authorization: Bearer <token>" \
  -F "caption=Weekend vibes" \
  -F "media=@./one.jpg" \
  -F "media=@./two.jpg"
```

Accepted types: JPG, PNG, WebP images (5MB each) and MP4, WebM, MOV videos (50MB). Images are uploaded in parallel, kept in the order you sent them, and capped at 1600px wide. If any upload fails, the ones that succeeded are deleted, so no orphan files are left behind.

**Editing and deleting**

- Only the **caption** can be edited, and only by the author (not even admins). Saving identical text isn't counted as an edit. A text-only post can't be emptied. Delete it instead.
- Deleting a post also removes its media from Cloudinary, plus its likes, comments and bookmarks.

---

### Likes

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/posts/:id/like` | Verified | Like a post |
| DELETE | `/posts/:id/like` | Login | Remove your like |

Both are safe to repeat: liking twice or unliking twice never double-counts, and the count never goes below zero.

```json
{ "liked": true, "likesCount": 12 }
```

---

### Bookmarks

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/posts/:id/bookmark` | Login | Save a post |
| DELETE | `/posts/:id/bookmark` | Login | Remove it from your saved posts |

Bookmarks are private to you. Both endpoints are safe to repeat.

```json
{ "bookmarked": true }
```

---

### Comments

| Method | Path | Access | Body | Description |
|---|---|---|---|---|
| GET | `/posts/:id/comments?limit=&cursor=` | **Public** | | Comments on a post, newest first (`limit` max 50) |
| POST | `/posts/:id/comments` | Verified | `text` | Add a comment (1 to 300 characters) |
| DELETE | `/comments/:id` | Login | | Delete a comment |

A comment can be deleted by **its author, the author of the post it's on, or an admin**. Comments cannot be edited.

```json
{
  "comment": { "id": "...", "postId": "...", "author": { "id": "...", "username": "bob" }, "text": "Nice!", "createdAt": "..." },
  "commentsCount": 3
}
```

---

### Notifications

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/notifications?limit=&cursor=` | Login | Your notifications, newest first (`limit` max 30) |
| GET | `/notifications/unread-count` | Login | `{ "count": 3 }`, for the bell badge |
| PATCH | `/notifications/:id/read` | Login | Mark one notification as read |
| PATCH | `/notifications/read-all` | Login | Mark all of them as read |

You get a notification when someone **likes** or **comments on** your post. You never get one for your own actions. Details:

- **One per person per post for likes.** Liking, unliking and liking again doesn't create duplicates, and unliking removes the notification.
- **Deleting a comment removes its notification.** Deleting a post (or a user) removes the notifications that point to it.
- Notifications **expire automatically after 60 days**.
- A failure while creating a notification never breaks the like or comment that caused it.
- There are no live pushes. The client **polls** the unread count (the web app does it every 30 seconds and when the tab regains focus). This keeps the server simple and works on hosts that put idle servers to sleep.

```json
{
  "notifications": [
    {
      "id": "...",
      "type": "like",
      "actor": { "id": "...", "username": "bob", "fullName": "Bob", "avatar": null },
      "post": { "id": "...", "caption": "Hello world" },
      "read": false,
      "createdAt": "..."
    }
  ],
  "nextCursor": null
}
```

`type` is `"like"` or `"comment"`. The exact post fields may differ slightly; check `toNotification` in the serializers.

---

### Sharing

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/share/posts/:id` | Public | A tiny HTML page for link previews (note: **no** `/api` prefix) |

Share this URL instead of your frontend URL: `https://your-api.com/share/posts/<postId>`.

Link scrapers (WhatsApp, Telegram, X, Slack) don't run JavaScript, so they can't read a React app. This route returns the preview tags (title, description, image) for them, and redirects real visitors straight to `CLIENT_URL/post/<id>`. All user text is HTML-escaped.

---

### Admin

Every route here requires the **Admin** level. The first admin is created from the terminal with `npm run make-admin`, never through the API.

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/admin/stats` | | Totals: users, verified, unverified, suspended, admins, new this week |
| GET | `/admin/users?status=&q=&page=&limit=` | | List users with their email. `status` is `verified`, `unverified` or `suspended`. `q` matches the start of a username or email. `limit` max 100 |
| GET | `/admin/users/:id` | | One user's full details |
| PATCH | `/admin/users/:id/verify` | | Mark a user as verified |
| PATCH | `/admin/users/:id/suspend` | | Suspend a user (takes effect immediately) |
| PATCH | `/admin/users/:id/unsuspend` | | Lift a suspension |
| PATCH | `/admin/users/:id/role` | `role` (`user` or `admin`) | Promote or demote |
| DELETE | `/admin/users/:id` | | Delete a user and all their posts, files, likes, comments, bookmarks and notifications |

**Safety rules**

- An admin can't suspend, demote or delete **themselves**
- An admin can't suspend or delete **another admin**. Demote them first
- Admins can also delete any post or comment through the normal endpoints above

---

## Data shapes

**User** (your own account, returned by auth endpoints)

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `username` | string | Lowercase, unique |
| `fullName` | string \| null | |
| `bio` | string | |
| `avatar` | string \| null | Image URL |
| `email` | string | Only ever shown to the owner (and admins) |
| `isVerified` | boolean | |
| `role` | `"user"` \| `"admin"` | |
| `createdAt` | ISO date | |

Other people's profiles have the same shape **without** `email`, `isVerified` and `role`. Admin responses add `isSuspended`, `providers` (e.g. `["google"]`) and `updatedAt`.

**Post**

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `author` | `{ id, username, fullName, avatar }` | |
| `caption` | string | May be empty on photo-only posts |
| `media` | array of `{ url, type, width, height }` | `type` is `"image"` or `"video"`. Empty for text posts |
| `likesCount` | number | |
| `commentsCount` | number | |
| `likedByMe` | boolean | Always `false` for visitors |
| `bookmarkedByMe` | boolean | Always `false` for visitors |
| `createdAt` | ISO date | |
| `updatedAt` | ISO date | |
| `editedAt` | ISO date \| null | Set only when the caption actually changed |

**Paginated lists:** `{ "posts": [...], "nextCursor": "..." | null }`, and the same with `comments`.

---

## Limits and rate limiting

**Content limits**

| What | Limit |
|---|---|
| Caption | 500 characters |
| Comment | 300 characters |
| Bio | 160 characters |
| Images per post | 10 |
| Image size | 5MB |
| Video size | 50MB (one video per post) |

**Rate limits** (per IP address; the `429` response includes `RateLimit` and `Retry-After` headers)

| Applies to | Limit |
|---|---|
| Everything under `/api` and `/share` | 600 requests per 15 minutes |
| Login, Google login, change password | 10 **failed** attempts per 15 minutes (successful logins aren't counted) |
| Register | 20 per hour |
| Verify, resend code, forgot and reset password | 10 per 15 minutes |
| Uploads (posts and avatars) | 30 per hour |

`/health` is never limited. When deploying behind a proxy (Render, Railway), the app uses `trust proxy` so each visitor is counted by their real IP.

---

## Errors

Every error uses the same shape:

```json
{ "message": "Invalid email or password" }
```

Validation errors also include `details`:

```json
{
  "message": "Validation failed",
  "details": [
    { "field": "username", "message": "Username must be at least 3 characters" },
    { "field": "password", "message": "Password must be at least 8 characters" }
  ]
}
```

| Status | Meaning |
|---|---|
| `400` | Invalid input, a wrong code, or a rule was broken |
| `401` | Missing, invalid or expired token, or wrong credentials |
| `403` | Not allowed: unverified email, suspended account, not the owner, or not an admin |
| `404` | Not found (invalid IDs also return 404, never 500) |
| `409` | Conflict, such as an email or username already in use |
| `413` | File too large |
| `429` | Too many requests. Wait and try again |
| `502` | An outside service failed (Cloudinary uploads, or Brevo sending an email). Try again |
| `500` | Unexpected server error (details are logged, never sent to the client) |

A `401` on a request that carried a token, or a `403` with the message `This account has been suspended`, means the session is over and the client should log the user out. A wrong password on the login endpoint is a `401` too, but without a token.

---

## Security notes

- **Passwords** are hashed with bcrypt (cost 12). Login runs a comparison even for unknown emails, so response time doesn't reveal which emails exist.
- **Verification codes** are random 6-digit numbers, stored only as an HMAC hash, limited to 5 attempts, and expire after 10 minutes. If the email can't be sent, the code is discarded so the user isn't stuck in the 60-second cooldown.
- **Emails** are built from a template where every dynamic value is HTML-escaped. The Brevo key lives only in the environment.
- **Google sign-in** verifies the token's signature and that it was issued for this app. Accounts are only linked by email when Google confirms the email is verified. If the existing account was never verified, its password is removed during linking, which prevents account pre-hijacking.
- **Validation:** every request body is checked with Zod, and unknown fields are stripped, which prevents mass-assignment (nobody can send `"role":"admin"`).
- **Uploads** are validated by type and size, and Cloudinary independently rejects files that aren't real images or videos.
- **Output:** responses are built by hand-written serializers, so a new database field can never leak by accident. Text placed in HTML (share pages) is escaped.
- **Headers and CORS:** Helmet sets secure headers, and CORS only allows `CLIENT_URL`.

---

## Known limitations

These are deliberate trade-offs for a small project, and good first improvements:

- **Rate-limit counters live in memory.** That's fine for one server instance. Running several would need a shared store such as Redis.
- **Uploads pass through the server's memory.** Strict size limits keep this safe for small deployments. Letting the browser upload straight to Cloudinary with a signed request would remove the load.
- **Like and comment counters are stored on the post** for fast feeds. They're updated in a separate step from the like or comment itself, so a crash between the two could drift a count by one. `npm run recount` repairs it.
- **Tokens last 7 days** and can't be revoked individually (there are no refresh tokens). Suspending or deleting a user does take effect immediately, because the database is checked on every request.
- **Notifications are polled, not pushed.** There can be up to ~30 seconds of delay. WebSockets or Server-Sent Events would make them instant but need extra infrastructure when running several instances.
- **Free hosting sleeps.** On Render's free plan the first request after 15 idle minutes takes about a minute while the server wakes up.
- **Not built yet:** Microsoft and Apple sign-in, follow/unfollow, grouped notifications ("Bob and 3 others liked..."), and comment editing.

---

## License

Add your license here.