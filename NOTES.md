# Candidate Notes

> Fill this in before submitting. We read this carefully — it's as important as the code.

## Architecture Decisions

### Why split reads (Firestore SDK) from writes (backend API)?

Reads go through Firestore directly because I needed real-time updates. onSnapshot() handles that natively — routing reads through the backend would break that without any real benefit.
Writes go through the backend because I can't trust the client to set ownerId correctly. If I let the frontend write directly to Firestore, nothing stops a user from sending someone else's UID as the owner. The backend strips whatever ownerId comes in the body and always uses the verified token instead.

### How is the Angular service layer structured?

Components call AuthService and TaskService. That's it — they never touch Firebase directly. I did this so if Firebase ever gets replaced, I'm changing service files, not hunting through components.
TaskService owns the Firestore listener. It starts after login and stops in ngOnDestroy. I made stopListener() a public method too so the component can call it when navigating away, not just when the service is destroyed.

### How do Firestore rules relate to the backend?

The backend is the main check. Firestore rules are a fallback in case someone skips the API and calls Firestore directly with a valid token. Both enforce the same thing — you can only access tasks you own — so a bug in one doesn't open everything up.

## What I Would Do Differently With More Time

**Pagination.** Returning all tasks in one query works for a demo but would fall apart 
with real data. I'd add cursor-based pagination using Firestore's startAfter().

**Optimistic UI updates.** Right now the UI waits for the server to confirm before 
showing a new task. Better UX would be to add it to the list immediately and remove 
it if the request fails.

**Migrate backend to TypeScript.** The backend is plain JavaScript which means no 
type checking. Moving to TypeScript would catch a whole class of bugs at compile 
time, especially around the Firestore document shapes and API response types.

**Frontend tests.** I focused on the backend since that's where the security code 
lives, but the Angular services need tests too.

**Upgrade Angular.** The project is on Angular 17 because that's what the scaffold 
used. I'd upgrade to the latest version to pick up security patches and avoid 
depending on deprecated packages.

**Create a UI with authentication to add admin role to users** By default the application could have a master admin user that would be the responsable to login and add new users to admin role. The new users could remove themselves from the admin role but not others

## Security Considerations

Every protected route goes through verifyToken middleware which calls verifyIdToken(token, true). The true flag checks if the token has been revoked — without it a signed-out user's token stays valid for an hour. Firebase error codes get mapped to plain messages before anything goes back to the client.

### What stops a user from reading another user's tasks?

* ownerId on writes always comes from the verified token, never the request body. There's a test that sends a different UID in the body and confirms it gets ignored.
* On PATCH and DELETE the backend fetches the document first and compares ownerId to the token UID. Returns 403, not 404 — returning 404 would let someone probe which IDs exist for other users.
* Firestore rules do the same check as a second layer.

## Trade-offs Made

* No frontend tests — spent the time on backend coverage instead. 21 tests covering all routes, auth failures, and the ownerId injection case.
* Global styles instead of component-scoped — quicker to build, fine for this scale.

## Questions / Assumptions

* Assumed tasks are private to each user with no sharing. The model would need to change if that's a requirement.
* Kept Angular 17 as-is since the scaffold was on that version. Upgrading mid-assessment wasn't worth the risk.
