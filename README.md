# Course Management Platform

Onramp Cohort 6 — Group 3

## Team
- Ali Nehme
- Shahinaz Wehbi
- Georges Kfoury

## UI prototype

The Course Management Platform capstone includes a public course demo and invite-only student accounts. The demo uses sample data in the browser. A full refresh resets the demo.

## Run locally

Use Node.js 22.14 or newer. From this folder, run:

```sh
npm ci
npm run dev
```

Open [the local workspace](http://localhost:3000). The demo needs no running PostgreSQL instance or API keys.

## Academy logo uploads

The academy creation form accepts an optional PNG, JPEG, or WebP logo of up to 2 MB. The app validates the image, resizes it to fit within 512 × 512 pixels, and stores a WebP copy. The bucket can stay private because the app serves the stored logos.

### Local MinIO

With Docker Desktop running, start the local service. The Compose file builds a pinned MinIO Community Edition release from source and binds both ports to loopback.

```sh
docker compose -f compose.minio.yml up -d --build
```

Set the following in `.env`. Compose uses the same access key and secret as the MinIO console login. These example credentials are for local use.

```dotenv
STORAGE_BUCKET="academy-logos"
STORAGE_REGION="us-east-1"
STORAGE_ENDPOINT="http://127.0.0.1:9000"
STORAGE_FORCE_PATH_STYLE="true"
STORAGE_ACCESS_KEY_ID="academy-dev"
STORAGE_SECRET_ACCESS_KEY="academy-dev-local-only"
```

Open the [MinIO console](http://localhost:9001), create a private bucket named `academy-logos`, and restart the Next.js dev server after saving `.env`.

### Production storage

- For AWS S3, set `STORAGE_BUCKET` and `STORAGE_REGION`, leave `STORAGE_ENDPOINT` empty, and set `STORAGE_FORCE_PATH_STYLE=false`. The app supports the AWS SDK's default credential chain when explicit storage credentials are omitted.
- For Cloudflare R2, set `STORAGE_BUCKET`, `STORAGE_REGION=auto`, `STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, and the R2 access key and secret.

Grant the app permission to read, write, and delete objects under the `academy-logos/` prefix. Deletion lets the app clean up a logo if academy creation fails after upload.

## Try student accounts

1. Create a local PostgreSQL database and copy `.env.example` to `.env`. Set `DATABASE_URL` for the database, generate a value for `AUTH_SECRET` with `openssl rand -base64 32`, and set `AUTH_URL` to the origin you will open in the browser.
2. Run `npx prisma migrate deploy` and then `npm run db:invite`. The invite command creates a fresh single-use Atlas Academy student code that expires in 24 hours. Run it again whenever you need a new code.
3. Go to [Create an account](http://localhost:3000/signup), enter the code, and then sign in. [Your account](http://localhost:3000/account) shows the assigned academy and role. Use **Open course demo** to explore the sample workspace or **Sign out** to end your session.

If you already created the starter `items` table before migrations were introduced, check that it matches `prisma/migrations/20261216090000_baseline_items/migration.sql`. Record that migration with `npx prisma migrate resolve --applied 20261216090000_baseline_items`, then run `npx prisma migrate deploy` to add the account tables.

## Try the student workspace

Signed-in students use real courses from the database at `/learn/<academy>`.

1. Complete the database setup in [Try student accounts](#try-student-accounts).
2. Run `npx prisma migrate deploy`, then `npm run db:seed-courses -- atlas`. The seed adds JS101, DES101 and GIT101 as published courses and API101 as a draft. You can run it again safely.
3. Sign in as an Atlas Academy student and choose **Open my courses** on [Your account](http://localhost:3000/account). Choose **Join a course** and enter `JS101`. An unknown code, a draft course or a course from another academy is rejected.
4. Open a lesson, read its materials and choose **Mark complete**. Module and course progress are saved to your account.

Run `npx playwright test tests/student.spec.ts` to check joining, progress and academy isolation.

## AI knowledge store

The AI features read lesson text, text materials, and PDF attachments as short passages stored with embeddings in Postgres (pgvector). Install [Ollama](https://ollama.com), pull the embedding model, and keep Ollama running:

```sh
ollama pull bge-m3
```

Set `OLLAMA_URL` and `OLLAMA_EMBED_MODEL` in `.env` as shown in `.env.example`. The migration enables the `vector` extension, so your Postgres must have pgvector installed (`brew install pgvector` for Homebrew Postgres). MinIO must be running to read PDF attachments.

```sh
npm run ai:index                                   # split every lesson into passages and embed new text
npm run ai:search -- "why is 0 == '' true?" JS101  # show the 5 closest passages in a course
```

Indexing reuses embeddings for unchanged passages, so running it again only embeds new or edited text. It does not check access; the AI features check enrollment and publication before searching.

## Walk through the demo

1. Open **Demo**, switch to **Instructor**, and open the **Web APIs 101** draft. Edit the course description, add a lesson to **HTTP fundamentals**, or expand a lesson to attach a local PDF or text file. Choose **Publish course**.
2. Switch to **Student**, choose **Join a course**, and enter `API101`. Open **HTTP requests and retries** and choose **Mark complete**. The outline updates immediately.
3. Open **Course assistant**, choose the suggested question about idempotent requests, and open the source. Ask a different question, then choose **Post to Q&A** to forward it to the course board.
4. From the board, switch to **Instructor**. Reply and mark the thread answered. Switch back to **Student** to see the reply.
5. Switch academies to **Cedar Bootcamp** to see a different course library and Q&A board.

The academy, role, and course views are represented in the URL. Drafts, enrollments, progress, attachments, and replies are held in memory for the current demo tab. Assistant answers are scripted and tied to the matching sample text. Student and instructor views simulate their respective permissions for review.

## Verify

```sh
npm run lint
npx next typegen
npx tsc --noEmit
npm run build
```

## Team review

- [Student library](docs/review/student-library.png) and [mobile layout](docs/review/mobile-library.png)
- [Instructor editor](docs/review/instructor-editor.png)
- [Lesson and cited assistant answer](docs/review/lesson-assistant.png)
- [Answered Q&A thread](docs/review/course-qa.png)

The ERD review should cover academy membership and roles, courses and their join codes, modules, lessons and materials, enrollment and per-student lesson completion, and course questions and replies. The demo connects two integration slices: instructor publishing and student enrollment with progress. Assistant retrieval will use the active academy and course as its scope.

### Banner artwork

[Atlas banner image](public/atlas-banner.webp), generated with the built-in ImageGen tool.

> Use case: productivity-visual. Asset: a wide editorial still life for the right half of a lavender dashboard banner in a modern software academy. A small stack of off-white course notebooks, an open blank notebook, one graphite pencil, and one small vivid purple acrylic shape on a lavender studio tabletop, photographed from an elevated three-quarter angle. Arrange the objects center-right and give the left edge empty lavender space so it will blend with a flat lavender UI. Soft daylight, believable paper grain and tactile materials, calm and playful, sophisticated product photography, lilac and indigo with a small soft lime accent, airy shadows. Wide 3:2 crop. No rendered text, numbers, logos or humans.
