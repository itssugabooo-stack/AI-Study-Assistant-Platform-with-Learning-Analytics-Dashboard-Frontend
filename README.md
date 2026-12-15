# StudyPilot | Web application

[Open StudyPilot](https://studypilot-ai-8ax3.onrender.com/) | [Backend repository](https://github.com/Indy-c/AI-POWERED-LEARNING-ANALYTICS-STUDY-ASSISTANT-BACKEND) | [API reference](https://studypilot-mamn.onrender.com/docs) | [Local setup](#local-setup)

StudyPilot turns a student's PDF into a sequence of lessons, practice questions and targeted reviews. The dashboard answers two questions: **What did I miss?** and **What should I study next?**

**Try it without an account:** On the [home page](https://studypilot-ai-8ax3.onrender.com/), choose **Explore a sample**. Read the lesson on refraction, answer a question under **Practice**, then open **Progress** to see how your answer changes the section status.

![StudyPilot student dashboard showing recovered concepts, sections to review and daily practice attempts](docs/student-overview.png)

*Student dashboard with sample data. The six concepts still needing review are grouped by section under Where to focus.*

## From a PDF to a study plan

1. **Upload a PDF.** Drag a text-based PDF into the Library. StudyPilot extracts the text automatically and builds an editable outline when you open Guided study.
2. **Study one section.** Read the lesson and follow a source link to check a concept against the original PDF page. Summary, Flashcards, Quiz and Roadmap are also available for the whole document.
3. **Practice and review.** If you miss a question about SQL outer joins, for example, review the explanation and retry the missed concept in a new scenario. The first attempt stays in your history.
4. **Return to your plan.** Review progress tracks previously missed concepts, not an average quiz score. The Study Plan prioritizes up to five next actions, including unfinished practice and sections that need review.

Use an unlocked PDF with selectable text, up to 10 MB. Guided study supports up to 300 pages and 1 million extracted characters. Check generated explanations against the source, especially on slides with diagrams or little text.

## Workspaces

After sign-in or session restoration, the app reads the user's role from `GET /users/me`. Students and administrators share account settings but have separate navigation and permissions. The API enforces those permissions independently.

| Workspace | Routes | What you can do |
| --- | --- | --- |
| Student | `/dashboard`, `/library` | Resume a lesson, see areas to review and manage PDFs. |
| Student | `/practice`, `/study-plan` | Compare first attempts and retries, review document quizzes and return to the next section. |
| Administrator | `/admin`, `/admin/students`, `/admin/activity` | Monitor activity, manage student access and review account status changes. |
| Administrator | `/admin/analytics`, `/admin/ai`, `/admin/health` | Explore engagement, PDF storage, generation performance and service health. |
| Both | `/account` | Edit a display name and manage sign-in methods. |

Admin trends cover 7, 30 or 90 days. Activity uses the browser's time zone; PDF storage snapshots use UTC. Missing measurements are not counted as zero. See the [administrator guide](https://github.com/Indy-c/AI-POWERED-LEARNING-ANALYTICS-STUDY-ASSISTANT-BACKEND/blob/master/docs/admin-operations.md) for access setup and metric definitions.

## Local setup

The frontend uses React 19, Vite 8, Tailwind CSS 4 and Lucide. Use Node.js 24 and npm. Start the [local FastAPI backend](https://github.com/Indy-c/AI-POWERED-LEARNING-ANALYTICS-STUDY-ASSISTANT-BACKEND#local-setup) on port 8000 for sign-in and saved study sessions.

1. From the directory containing `package.json`, run `npm ci`.
2. Set these values in `.env.local` before starting Vite:

   ```dotenv
   VITE_API_BASE_URL=http://localhost:8000
   VITE_GUIDED_STUDY_ENABLED=true
   ```

3. Run `npm run dev` and open [localhost:5173](http://localhost:5173/). The dev server uses this exact port so authentication redirects match the API settings.

**Keep credentials on the backend.** Vite exposes `VITE_*` values to the browser. If `VITE_API_BASE_URL` is omitted, the client uses the hosted API, not your local database.

## Development and deployment

```sh
node --test tests/*.test.mjs
npm run lint
npm run build
```

Serve the generated `dist/` directory as a single-page app. Rewrite direct page requests to `index.html` so refreshing a lesson or returning from sign-in works. Set the API URL and `VITE_GUIDED_STUDY_ENABLED=true` **before building**. Guided study defaults to enabled in development only; disabling it restores the document-based dashboard and tools.

| Code | Responsibility |
| --- | --- |
| [Routes](src/routes.js) and [workspace gate](src/components/WorkspaceGate.jsx) | Parse links, restore sessions and select the correct workspace. |
| [Pages](src/pages) and [components](src/components) | Student and admin screens, shared controls and the [interactive sample](src/components/StudyToolPreview.jsx). |
| [API client](src/api) | Send requests to FastAPI and handle responses. |
| [Tests](tests) | Check frontend behavior using the Node.js test runner. |

Guided links use `/library/:documentId?tool=study&section=:sectionId&part=:partId`. For a whole-document tool, set `tool` to `summary`, `flashcards`, `quiz` or `roadmap`. Older `/library/:documentId/text` links open Summary.
