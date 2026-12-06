# Course Management Platform

Onramp Cohort 6 — Group 3

## Team
- Ali Nehme
- Shahinaz Wehbi
- Georges Kfoury

## UI prototype

This is the UI prototype for the Course Management Platform capstone. It runs with sample data in the browser. A full refresh resets the demo.

## Run locally

Use Node.js 22.14 or newer. From this folder, run:

```sh
npm ci
npm run dev
```

Open [the local workspace](http://localhost:3000). The demo needs no running PostgreSQL instance or API keys.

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
