# Stillwater

Vite + React + Firebase journal with local IndexedDB pending-upload recovery, post-compression 2,000,000-byte enforcement, and owner-gated Firestore/Storage rules.

## Setup & Deploy

```bash
npm install
npm run build
firebase deploy --only firestore:rules,storage:rules
```

Optional environment variables (`.env.local`):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
