# Game Changers

The public page and recruiter tools share a Vinext app. Open the home page and choose Recruiter Login. The two preview buttons also work through `/?preview=leader` and `/?preview=recruiter`.

## Preview

The preview uses fictional candidates. Both roles use the same browser-local sample data. The recruiter preview opens Sandeep’s assignments, falling back to the next active recruiter if needed. Reset demo restores the samples. Exit demo ends this preview session. No demo operation sends invitations, logs into a live recruiter account, or writes to the live hotlist.

## Team accounts

The site remains private at the hosting layer. Supabase is the separate recruiter sign-in used by the original team page. The shipped SDK is version 2.121.0 with its license in public/vendor. The project URL and browser publishable key are from the provided source. Keep privileged keys out of this project.

The public directory requests only names, aliases, roles, designations and photo URLs from public_profiles. The profile dialog loads one person's additional public fields. Public visibility depends on the database view. The team leader’s fallback contacts come from the original page. Other email and phone records are kept in the authenticated workspace. The local cast list supplies missing profiles when the service is offline.

Live sign-in requires active profiles linked by user_id. The original profiles table and its access policies must allow users to view and edit their own public fields. Only the team leader should have access to the full roster and manage is_active. Keep role changes outside the editable fields. Invitation emails rely on the existing create-recruiter and complete-recruiter-invite functions and their pending-invitation metadata. Review the invitation function's destination and Supabase redirect settings before distributing live links.

The password recovery return URL ends with `/?reset=1`. The invitation return URL ends with `/?invite=1`. The current deployment is owner-only, so team access also requires an appropriate hosting audience before using it with others.

Candidate records for signed-in accounts use the Site's D1 database. The API verifies Supabase identity, pending status, and active membership on each request. The team leader manages all records. Recruiters can read and change only their own assignments. The update timestamp detects conflicting edits. Export uses the currently filtered records.

## Checks

Run `node tests/workflows.mjs` on Node 24 with dependencies installed for simulated authentication, profile, CSV and SQLite checks. Run `node_modules/.bin/tsc --noEmit` for TypeScript checks. Tests do not call the production services.
