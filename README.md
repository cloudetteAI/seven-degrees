# 7 Degrees: AI Study Groups

Mobile-first multi-group study hub. **Home** is the Explore and welcome page: it explains the app, shows what to expect, and lists public groups. **Hub** is your personal study space for the group selected in the top-bar Study Group dropdown. **Group #1** stays Google Cloud Generative AI Leader, including the weekly Google Skills syllabus, exam domains, practice quiz, and flashcards. Signed-in members can also browse public groups, join with an invite code, or create a group from the preset certification catalog.

Signed-out visitors land on Home with a live **Sign in with Google** control and can browse open groups without an account. Hub asks signed-out visitors to explore Home first. Tapping **Yes, I'm in** enrolls the signed-in Google account in the selected group. Group size is chosen at create time, from 2 to 20. Progress saved while signed out stays in `localStorage` and merges into Cloud Firestore after Google Sign-In.

After sign-in, members pick a 1–7 character display name and a study avatar. They can keep a preset icon or upload a photo and turn it into a Cyborg Avatar in the browser. Weekly check-ins, course-tagged comments with likes and replies, the **Chat Room**, and the **Group Progress Board** are available only while signed in. The hub also shows a Courses list, a personal progress sidebar, and the honey cyborg intro video. The public privacy page is [`public/privacy.html`](public/privacy.html). Deployable web files live in [`public/`](public/).

## Local preview

```bash
npm run serve
```

Open `http://localhost:8080`. Firebase config lives in [`public/config.json`](public/config.json) for project `ai-study-group-hub-17fe5`.

## Tests

```bash
npm test
npm run test:rules
```

`npm test` stays the fast unit suite. `npm run test:rules` starts the Firestore emulator and checks real allow/deny rules. See [docs/governance.md](docs/governance.md) and [docs/data-map.md](docs/data-map.md).

## Deploy

See [DEPLOY.md](DEPLOY.md). Firebase Hosting target: `https://ai-study-group-hub-17fe5.web.app`. The old GitHub Pages URL redirects there automatically.
