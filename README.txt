JALIN — website with PHP backend and MariaDB/MySQL database
===========================================================

Stack: static HTML/CSS/JS frontend + PHP 8 (PDO, no framework) + MariaDB/MySQL. Works on XAMPP.

INSTALL (XAMPP)
1. Copy this folder to htdocs/jalin (any folder name works; links are relative).
2. Start Apache and MySQL in XAMPP.
3. Create the database and import the schema:
     phpMyAdmin > Import > database/jalin.sql
   (or: mysql -u root < database/jalin.sql). The file creates `jalin_db` if it is missing.
   Optional sign-dictionary words: import database/seed_dictionary.sql.
   Upgrading from the old v1 schema? Import database/migrate_v1_to_v2.sql FIRST, then jalin.sql.
   The migration is non-destructive: old tables are kept as legacy_v1_*.
4. Copy .env.example to api/.env and edit it (see below).
   Existing database: import database/migrate_v2_admin_course_management.sql to grant admins course/content editing.
   Existing database: import database/migrate_v4_course_publish.sql to let admins and superadmins change publication status.
   Existing database: run php api/cli/migrate-translator-history.php to enable translator history.
5. Create the first superadmin (there is deliberately no web page for this):
     php api/cli/create-superadmin.php
6. Open http://localhost/jalin/ and log in.

OPTIONAL BEGINNER COURSES
  Preview the English, Arabic, BISINDO and Indonesian curriculum with
    php api/cli/seed-beginner-courses.php
  Add missing courses with
    php api/cli/seed-beginner-courses.php --apply
  Existing course slugs are skipped. BISINDO is added as a draft for signer review.

CONFIGURATION (api/.env)
  APP_URL                      Public URL of the site, no trailing slash.
  APP_SECRET                   Long random string:  php -r "echo bin2hex(random_bytes(32));"
  DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASS
  REQUIRE_EMAIL_VERIFICATION   true (default): new accounts must enter a 6-digit emailed code.
                               false: accounts are active and logged in right after sign-up.
  MAIL_DRIVER                  smtp (real email; set SMTP_*) or log (development: mails are written to
                               storage/logs/mail.log instead of being sent).
  TRANSLATION_API_URL             LibreTranslate-compatible server URL, e.g. https://your-provider.example
  TRANSLATION_API_KEY             Provider key, stored only in api/.env; translation stays unavailable until configured.
  Never commit api/.env.

ROLES (stored in the database: roles, permissions, role_permissions)
  Superadmin  Everything: create / edit / delete courses, manage users, change roles, add admins,
              platform statistics.
  Admin       Create and manage courses, modules and lessons. Cannot manage users or roles, or create admins.
  User        Browse courses, enroll, take lessons, track progress. No admin access.
New sign-ups are always "User". Every rule is enforced by the PHP API (401 not logged in, 403 not allowed);
hiding menu items in the frontend is only a convenience.

WHAT IS WHERE
  index.html, login.html, developer.html   Public pages; the login / sign-up / verify / reset popup calls api/auth/*.
  dashboard.html                           Signed-in app (hash routes: #/dashboard, #/learn, #/courses, #/users ...).
                                           Redirects to the login popup when the API answers 401.
  api/                                     JSON endpoints (auth, courses, learning, activity, admin, profile ...).
  database/jalin.sql                       Schema + the three roles and their permissions. No demo data.
  storage/                                 Logs (not web-accessible).

DASHBOARD DATA
  All figures come from the database: lessons and modules completed, minutes (measured by the server),
  streak, recent activity, platform totals (admin roles). With no data everything shows 0 / 0% / empty states.
  Charts are grouped by the viewer's local day.

NOTES
  - "Manage platform content" for superadmins is courses, modules, lessons and user accounts. There is no
    separate site-settings screen.
  - Quizzes, achievements and daily challenges of the old v1 schema were not part of this build; their data
    stays in legacy_v1_* tables after migration.
  - Palette: Warm Ivory #F5F1E8, Muted Sky Blue #8DB8C7, Deep Teal #315B68, Soft Sand #E6B98A,
    Sage Green #D5DFD5, Charcoal #292E32.
