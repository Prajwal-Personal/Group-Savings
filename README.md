# SquadStash

The Vite web app uses Firebase Authentication and Cloud Firestore in project `squadstash-2027-3a055`. Vercel builds the site from GitHub. Firestore rules deploy separately.

## Running and testing

- Use Node 24, then run `npm ci`, `npm test` and `npm run build`.
- `npm run dev` uses the configured Firebase project, including live writes. Use a separate Firebase project for development that changes data.
- With Java and the Firebase CLI installed, run `firebase emulators:exec --only firestore --project demo-squadstash "node rules-check.mjs"` to test permissions locally. The practice test assumes Dec 24, 2026 or later.
- To publish reviewed rule changes, a project maintainer can run `firebase deploy --only firestore:rules --project squadstash-2027-3a055`. Client configuration in src/firebase-config.json identifies the public web app. Never add service account keys or admin credentials.

## Group access

Create an account or sign in with email and password. Use **My groups** to reopen a group on another device. The 12-character invite is a bearer invitation for signed-in users. Share it privately. Participants see names, short user identifiers and contribution status. The proof image is restricted to the submitter and group creator and deleted from Firestore when reviewed. The creator reviews all submissions including their own.

December practice days and the January 2027 challenge unlock at midnight in India. Firestore enforces the unlock time, identities, review transitions and pending limit. The shared schedule determines amounts. Approved days cannot be resubmitted.

Groups created before cloud sign-in only exist in the original browser. A creator using the same email there can reuse a group name and goal when creating a new online group. This generates a fresh code and schedule. Local history, previous memberships and old screenshots stay on the original device. No money is transferred by this app.
