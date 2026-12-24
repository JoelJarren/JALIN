# Implementation Plan — JALIN Feature Revisions

## Overview
Implement four specific revisions to the existing JALIN website while preserving all existing functionality.

---

## Feature 1 — English ↔ Indonesian Translator

### Goal
Add a fully functional bidirectional English–Indonesian translator integrated with the existing translator UI without breaking sign-language features.

### Architecture
- **Backend**: Create new API endpoint `/api/translator.php` (or similar) for translation requests
- **Frontend**: Extend existing `translator.js` with translation controls
- **Data Flow**: Frontend → Backend PHP → Translation API → Frontend response

### Key Requirements
- English → Indonesian translation
- Indonesian → English translation
- Automatic language detection (if supported)
- Manual language selection UI
- Swap source/target languages
- Translation output display
- Copy translated text
- Clear input
- Loading indicators
- Error handling
- Empty-input validation
- Handling of long text
- API credentials on backend only, via environment variables
- Never expose secret keys in frontend JavaScript

### Files to Create/Modify
- `api/translator.php` — new backend endpoint for translation
- `js/translator.js` — add translation UI controls and logic
- `.env` — add translation API credentials (if not already present)

### Translation Engine Options
- Inspect project for existing translation provider
- If none exists, select reliable translation API (e.g., LibreTranslate self-hosted, or cloud provider with proper credential handling)
- Keep credentials in `.env` and access via `config()` helper

---

## Feature 2 — Mobile Hamburger Menu

### Goal
Ensure the mobile navigation hamburger menu works correctly with all specified interactions.

### Current State
- Mobile sidebar already implemented in `dashboard-shell.js`
- Drawer open/close functionality exists
- Scrim interaction exists
- Close button exists

### Inspection Items (from pasted instructions)
- Hamburger button ✅ (exists in `dashboard-shell.js`)
- Sidebar opening and closing ✅
- Overlay interaction ✅
- Close button ✅
- Navigation interactions ✅ (closes sidebar on link click)
- Automatic closing after navigation ✅
- Keyboard accessibility ✅ (handled in `dashboard-shell.js`)
- Mobile responsiveness ✅ (media queries in CSS)
- Horizontal overflow — check

### Fixes Needed
- Verify no horizontal overflow issues on mobile
- Ensure all navigation links properly close the drawer
- Test on actual mobile viewport

### Files to Modify
- `js/dashboard-shell.js` — minor fixes if needed
- `css/site.css` — fix any overflow issues

---

## Feature 3 — Interactive Sign Language Alphabet Dictionary (A–Z)

### Goal
Revise the sign language dictionary to focus exclusively on the alphabet with an interactive A–Z selector.

### Requirements

#### A. Alphabet Selector
- Display all 26 letters: A B C D E F G H I J K L M N O P Q R S T U V W X Y Z
- Currently selected letter visually highlighted
- Only one letter selected at a time
- Selection updates dictionary result immediately
- Visual distinction between selected, hovered, and unselected letters
- Mouse, touch, and keyboard support

#### B. Dictionary Result Display
- When user selects a letter, display its sign-language entry
- Show: selected letter, letter name/identifier, BISINDO alphabet reference
- Image or animation demonstrating the sign when available
- Relevant description/learning information if available
- For letter A: shows A result; for B: highlights B and shows B result

#### C. Layout and Interaction
- Two organized areas: alphabet selection area + selected-letter result area
- Selected-letter result prominent and easy to understand
- Do NOT display all 26 results simultaneously
- Keep interface simple

#### D. Data Integrity
- Use authentic BISINDO alphabet references
- Clearly distinguish BISINDO from other sign-language systems
- Do not invent gestures
- Do not assume all sign languages share identical alphabet signs
- If reference images unavailable: properly designed missing-asset state
- Do not display fake sign-language illustrations as authentic references

### Existing Dictionary Architecture
- `/api/dictionary/signs.php` — returns all signs with favorites
- `/api/dictionary/favorite.php` — toggle favorite status
- `/api/dictionary/phrase-delete.php` — delete phrases
- `/api/dictionary/phrases.php` — manage saved phrases
- `/database/jalin.sql` — `dictionary_signs` table and `user_sign_favorites`

### Files to Create/Modify
- Add dictionary sign data for all 26 BISINDO letters (or query existing data)
- Modify dictionary UI to have alphabet selector + result display
- Potentially create new API endpoint or extend existing dictionary API
- Update dashboard or dedicated dictionary page

---

## Feature 4 — Complete Separate Admin and Superadmin Management Dashboards

### Goal
Create genuinely separate dashboard experiences for Admin and Superadmin roles, completely separate from the learning-oriented User dashboard.

### A. User Dashboard (Preserve Existing)
- Keep existing learning experience
- Learning dashboard, progress, language courses
- Translator, sign language dictionary
- Activity history, user profile
- Do not unnecessarily redesign

### B. Admin Dashboard — Website Management Only
**Must NOT contain:**
- Student learning progress
- Personal learning statistics
- Learning activity charts
- User learning progress cards

**Must contain (website management):**
- Overview (total courses, published/draft counts)
- Course Management (create, edit, view courses)
- Learning Content Management
- Profile
- Settings

**Admin permissions:**
- Create courses
- Edit courses
- Manage learning content
- View relevant management information

**Admin cannot:**
- Manage superadmin accounts
- Promote users to superadmin
- Change platform-wide permissions
- Access superadmin-only features

### C. Superadmin Dashboard — Full Platform Management
**Suggested navigation:**
- Platform Overview
- User Management
- Admin Management
- Course Management
- Learning Content
- Role & Permission Management
- Platform Statistics
- System Settings
- Profile

**Superadmin capabilities:**
- Manage all users
- Create and manage admin accounts
- Assign and manage roles
- Manage courses
- Manage learning content
- View platform statistics
- Manage administrative settings
- Access all authorized management features

### D. Dashboard Design and Layout — Very Important
- ❌ No empty dashboards
- ❌ No layouts with content in one small area and large empty portions
- ✅ Use available screen space effectively
- ✅ Balanced content layout
- ✅ Avoid excessive empty space
- ✅ Avoid unnecessarily large gaps between sections
- ✅ Consistent grid system
- ✅ Organize information into meaningful sections
- ✅ Appropriately sized management cards
- ✅ Tables and management lists where relevant
- ✅ Recent management activity with actual data
- ✅ Quick-action sections for frequently used tasks
- ✅ Visually complete without overcrowding
- ✅ Consistent spacing and alignment
- ✅ Responsive on desktop, tablet, and mobile

### Overview Structure (balanced layout)
- Header with page title and contextual actions
- Management summary cards
- Main management section
- Recent updates or activity section
- Quick actions
- Relevant data tables or lists

### E. Strict Dashboard Separation
- User dashboard: learning-oriented
- Admin dashboard: management-oriented
- Superadmin dashboard: full-platform-management-oriented
- Each role has own navigation
- Each role has own appropriate dashboard content
- Admin and Superadmin must NOT be redirected into regular learning dashboard
- Do not simply hide user dashboard widgets based on role
- Implement genuinely separate dashboard experiences

### F. Backend Security (CRITICAL)
- ❌ Frontend separation alone NOT sufficient
- ✅ Regular users cannot access admin endpoints (403)
- ✅ Admins cannot access superadmin-only endpoints (403)
- ✅ Superadmins can access all authorized management endpoints
- ✅ Unauthorized requests return HTTP 403
- ✅ Unauthenticated requests return HTTP 401 where appropriate
- ✅ Never rely exclusively on frontend navigation restrictions
- ✅ Preserve existing authentication and security mechanisms

### Existing Authorization Backend
- `api/middleware/admin.php` — `require_permission('permission')` 
- `api/helpers/rbac.php` — `role_permissions()`, `user_can()`
- Three roles with fixed IDs: superadmin (1), admin (2), user (3)
- Permissions stored in `role_permissions` table
- Endpoints use `require_permission()` to check access

### Files to Create/Modify
- New PHP endpoints for admin/superadmin features
- Modify `dashboard-admin.js` for admin-specific UI
- Modify `dashboard-shell.js` for role-based sidebar navigation
- Modify `dashboard-data.js` for admin/superadmin API methods
- Database: ensure proper permissions/roles setup

---