# AI use log

We used Claude (Claude Code and claude.ai). AI wrote a large part of the code and drafted documents. Team members review the work through pull requests and are responsible for it.

| Date | What AI was used for | How it was checked | What had to be changed or is still limited |
| --- | --- | --- | --- |
| 6 Dec | Bug fixes in the first version of the app, a demo mode, tighter database permissions, CI | Type check, build, walkthrough in the browser | |
| 6 Dec | Drafting user stories SCRUM-17 to SCRUM-23 for the claim and admin flow | Entered into Jira and distributed over sprints | The older stories still did not match the app in places (lost report, who marks an item returned) |
| 6 to 7 Dec | Drafting the vision, Definition of Done and Gherkin scenarios | Pull requests #3, #6, #7, #8 | Two AI-written scenarios rejected a wrong answer automatically and returned an item on approval. Both contradicted our rules and were rewritten |
| 7 Dec | Screen mockups for lost reports, claims and the admin page | Approved before any code was written | |
| 7 Dec | Lost reports, verification question, claims, admin review, date filter, unit tests, Cucumber steps (PR #9) | Tests written first for the key rules, CI, browser walkthrough on phone and desktop sizes | The database migration had not been run on a real database at that point |
| 7 Dec | Replacing Supabase with our own Node and PostgreSQL backend, integration tests, coverage gate (PR #10) | CI, tests on real PostgreSQL, walkthrough of registration, claim, chat and password reset | Known limits: rate limits are kept in memory, uploaded photos are public to anyone with the link, changing the password does not ask for the current one |
| 7 Dec | Deployment scripts and server setup | Health check, login page, a test e-mail, registration on the live site | Coverage numbers measure the server and the web app logic, not the React screens |
| 7 Dec | One small unit test and a study sheet for each member (SCRUM-5, 17, 21, 22) | All 8 tests, type check and lint passed before handing them out | The tests were drafted by AI. Each member uploads and must be able to explain their own |
| 7 Dec | Writing Given-When-Then acceptance criteria on the 19 Jira stories, aligned with what the app does | Compared with the code, then read back from Jira | Written after the features were built. SCRUM-15 and SCRUM-19 promised things the app does not do and were reworded |
| 9 Dec | Study notes with likely discussion questions, and turning on automatic deployment from GitHub Actions | A manual workflow run passed CI, deploy and health check | Members must check every answer against what they actually did. The deploy key is limited to the one deploy command |

## What we learned

- AI output was wrong in places even when it looked complete. Checking it against our own rules caught that.
- Tests on a real database mattered more than tests on the demo backend.
