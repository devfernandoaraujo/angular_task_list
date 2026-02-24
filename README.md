# Senior Developer Technical Assessment
## Task Management App — Firebase + Node.js + Angular

> ⏱ Estimated time: 4–6 hours  
> Stack: Firebase (Auth + Firestore) · Node.js (Express) · Angular 17+

---

## Overview

Build a small but complete **Task Management App**. You are not being evaluated on UI design — we care about **architecture, security decisions, code quality, and depth of knowledge**.

---

## Project Structure

```
/
├── backend/          ← Node.js Express API
├── frontend/         ← Angular app
└── firebase/         ← Firestore rules + indexes
```

---

## Requirements

### 1. Firebase Setup
- [X] Firebase project connected via environment config (no hardcoded keys)
- [X] Firestore security rules that are **not** wide open (`allow read, write: if true` is an automatic fail)
- [X] Auth enabled (Email/Password at minimum)

### 2. Backend — Node.js
- [X] Express server with proper middleware structure
- [X] **Firebase ID token verification** on all protected routes (this is a key requirement)
- [X] CRUD endpoints for tasks (`GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, `DELETE /tasks/:id`)
- [X] Server-side input validation (not just frontend)
- [X] Proper error handling: structured JSON errors, correct HTTP status codes
- [X] Environment-based config via `.env` (see `.env.example`)

### 3. Frontend — Angular
- [X] Auth flow: Register, Login, Logout
- [X] Route guards protecting the main app
- [X] HTTP interceptor that attaches the Firebase ID token to backend requests
- [X] Task list with **real-time Firestore listener** (not polling)
- [X] Create, update, and delete tasks
- [X] Reactive forms with validation
- [X] Observable subscriptions properly cleaned up (no memory leaks)
- [X] Service layer — no direct Firestore/HTTP calls from components

### 4. Bonus (optional but valued)
- [X] Role-based access (admin vs user), enforced in both Firestore rules and backend
- [ ] A Cloud Function trigger (e.g., log task creation, update a counter)
- [X] At least one unit test per layer (service, backend endpoint)
- [X] Deployed and working (Firebase Hosting + Cloud Run or Firebase Functions)

---

## Getting Started

### Prerequisites
- Node.js 18+
- Firebase CLI: `npm install -g firebase-tools`
- Angular CLI: `npm install -g @angular/cli`

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Fill in your Firebase service account values in .env
npm run dev
```

### Frontend Setup
```bash
cd frontend
npm install
# Update src/environments/environment.ts with your Firebase config
ng serve
```

### Firebase
```bash
firebase login
firebase init   # Select Firestore, Functions (optional), Hosting
firebase deploy --only firestore:rules
```

---

## Submission

Please submit a GitHub repo link. Include a brief `NOTES.md` explaining:
1. Any architectural decisions you made and why
2. What you would do differently with more time
3. Any security considerations you thought about

---

## Evaluation Criteria

| Area | Weight |
|------|--------|
| Firebase token verification (backend) | High |
| Firestore security rules | High |
| Angular architecture & reactive patterns | High |
| Error handling & edge cases | Medium |
| Code quality & structure | Medium |
| Bonus tasks | Nice to have |

See the full scoring rubric in `SCORING_RUBRIC.md`.
