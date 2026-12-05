# Cutover auth and environment (P5.10)

The content-only cutover does not migrate users or credentials. The legacy database remains untouched as the archive. The PM creates the admin and demo accounts after the content transform.

The system-account script reads `SYSTEM_SCHOOL_ID`, `SYSTEM_ADMIN_PASSWORD`, and `SYSTEM_DEMO_PASSWORD`. The PM creates Secret Manager secrets `ra-web-system-admin-password` and `ra-web-system-demo-password`, then sets the password values for the one system-account run. The script hashes both passwords through `@reading-advantage/auth`; it never logs a password.

The app uses username or email and password through PostgreSQL sessions. Classroom OAuth remains separate and uses `CLASSROOM_CLIENT_ID`, `CLASSROOM_CLIENT_SECRET`, and `CLASSROOM_REDIRECT_URI`.

The production revision uses the required names in `production-deploy-plan.md`. This document records names only, never values. The image build receives no secret.
