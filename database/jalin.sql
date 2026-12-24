-- =====================================================================
-- JALIN — Journey Across Languages, Inclusion & Networks
-- MariaDB 10.11 installation script  (database: jalin_db)   schema version 2
--
-- FRESH INSTALL:   import this file (phpMyAdmin -> Import, or: mysql -u root -p < database/jalin.sql)
-- UPGRADING FROM VERSION 1 (roles learner/editor/admin, languages/modules tables)?
--                  import database/migrate_v1_to_v2.sql FIRST, then this file.
--
-- SAFE TO RE-RUN: this script never drops or truncates anything.
--   * CREATE DATABASE / CREATE TABLE use IF NOT EXISTS
--   * reference rows (roles, permissions) use INSERT IGNORE on unique keys
--
-- There is NO demo data here. A fresh database has zero courses and zero lessons; the first
-- superadmin is created from the command line:  php api/cli/create-superadmin.php
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `jalin_db`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `jalin_db`;

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 0. Schema bookkeeping
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `schema_version` (
  `version`    INT UNSIGNED NOT NULL,
  `note`       VARCHAR(120) NOT NULL,
  `applied_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`version`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 1. Roles and permissions (RBAC). Exactly three roles; ids are fixed because code relies on the slugs.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id`          TINYINT UNSIGNED NOT NULL,
  `slug`        VARCHAR(20) NOT NULL,                        -- superadmin | admin | user
  `name`        VARCHAR(40) NOT NULL,
  `description` VARCHAR(200) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `permissions` (
  `id`          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug`        VARCHAR(40) NOT NULL,
  `description` VARCHAR(200) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permissions_slug` (`slug`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `role_permissions` (
  `role_id`       TINYINT UNSIGNED NOT NULL,
  `permission_id` SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (`role_id`, `permission_id`),
  CONSTRAINT `fk_rp_role`       FOREIGN KEY (`role_id`)       REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. Accounts
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email`             VARCHAR(254) NOT NULL,                 -- stored lowercase; unique (case-insensitive collation)
  `password_hash`     VARCHAR(255) NOT NULL,                 -- password_hash() output only
  `role_id`           TINYINT UNSIGNED NOT NULL DEFAULT 3,   -- 3 = user (least privilege by default)
  `status`            ENUM('active','suspended') NOT NULL DEFAULT 'active',
  `email_verified_at` DATETIME NULL,
  `last_login_at`     DATETIME NULL,
  `created_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role_id`),
  KEY `idx_users_created` (`created_at`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `user_profiles` (
  `user_id`       BIGINT UNSIGNED NOT NULL,
  `display_name`  VARCHAR(40) NOT NULL,
  `bio`           VARCHAR(500) NOT NULL DEFAULT '',          -- plain text, max 500 chars, never rendered as raw HTML
  -- Avatar configuration (same shape as js/avatar.js): initials | preset | photo
  `avatar_type`   ENUM('initials','preset','photo') NOT NULL DEFAULT 'initials',
  `avatar_bg`     ENUM('sage','blue','teal','ivory','sand') NOT NULL DEFAULT 'blue',
  `avatar_preset` VARCHAR(20) NULL,
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Re-encoded avatar image bytes (WebP/JPEG, <= ~300 KB). Kept out of the web root by living in the database.
CREATE TABLE IF NOT EXISTS `user_avatar_photos` (
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `mime_type`  ENUM('image/webp','image/jpeg') NOT NULL,
  `data`       MEDIUMBLOB NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_avatar_photo_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- One-time codes. Only an HMAC of the code is stored, never the code itself.
CREATE TABLE IF NOT EXISTS `email_verification_codes` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`     BIGINT UNSIGNED NOT NULL,
  `code_hash`   CHAR(64) NOT NULL,
  `attempts`    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `expires_at`  DATETIME NOT NULL,
  `consumed_at` DATETIME NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_evc_user` (`user_id`, `consumed_at`, `expires_at`),
  CONSTRAINT `fk_evc_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`     BIGINT UNSIGNED NOT NULL,
  `code_hash`   CHAR(64) NOT NULL,
  `attempts`    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `expires_at`  DATETIME NOT NULL,
  `consumed_at` DATETIME NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_prt_user` (`user_id`, `consumed_at`, `expires_at`),
  CONSTRAINT `fk_prt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pending "change my email" requests (verified by a link sent to the NEW address)
CREATE TABLE IF NOT EXISTS `email_change_requests` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`     BIGINT UNSIGNED NOT NULL,
  `new_email`   VARCHAR(254) NOT NULL,
  `token_hash`  CHAR(64) NOT NULL,
  `expires_at`  DATETIME NOT NULL,
  `consumed_at` DATETIME NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ecr_token` (`token_hash`),
  KEY `idx_ecr_user` (`user_id`, `consumed_at`),
  CONSTRAINT `fk_ecr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Rate limiting for login / registration / OTP endpoints (keys are hashed; no raw emails or IPs)
CREATE TABLE IF NOT EXISTS `auth_attempts` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `action`      VARCHAR(40) NOT NULL,
  `key_hash`    CHAR(64) NOT NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_attempts_lookup` (`action`, `key_hash`, `created_at`)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. Courses:  course -> module -> lesson
--    (The dashboard calls a course a "language module"; a course is one language, e.g. BISINDO.)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `courses` (
  `id`           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug`         VARCHAR(80) NOT NULL,
  `title`        VARCHAR(120) NOT NULL,
  `short_title`  VARCHAR(30) NOT NULL,
  `description`  VARCHAR(500) NOT NULL DEFAULT '',
  `kind`         ENUM('sign','spoken') NOT NULL DEFAULT 'spoken',
  `level`        ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
  `is_published` TINYINT(1) NOT NULL DEFAULT 0,              -- drafts are visible to admins only
  `created_by`   BIGINT UNSIGNED NULL,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_courses_slug` (`slug`),
  KEY `idx_courses_published` (`is_published`, `created_at`),
  KEY `idx_courses_creator` (`created_by`),
  CONSTRAINT `fk_courses_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `course_modules` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `course_id`   BIGINT UNSIGNED NOT NULL,
  `title`       VARCHAR(120) NOT NULL,
  `description` VARCHAR(300) NOT NULL DEFAULT '',
  `sort_order`  SMALLINT NOT NULL DEFAULT 0,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cmodules_course` (`course_id`, `sort_order`),
  CONSTRAINT `fk_cmodules_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- course_id is repeated here on purpose: it keeps per-course lesson counts and progress queries to one join.
CREATE TABLE IF NOT EXISTS `lessons` (
  `id`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `module_id`         BIGINT UNSIGNED NOT NULL,
  `course_id`         BIGINT UNSIGNED NOT NULL,
  `title`             VARCHAR(120) NOT NULL,
  `summary`           VARCHAR(300) NOT NULL DEFAULT '',
  `content`           TEXT NULL,                             -- plain text; the UI escapes it, never raw HTML
  `sort_order`        SMALLINT NOT NULL DEFAULT 0,
  `estimated_minutes` TINYINT UNSIGNED NOT NULL DEFAULT 8,   -- short sessions are ~5-10 min
  `created_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lessons_module` (`module_id`, `sort_order`),
  KEY `idx_lessons_course` (`course_id`),
  CONSTRAINT `fk_lesson_module` FOREIGN KEY (`module_id`) REFERENCES `course_modules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_lesson_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_lesson_minutes` CHECK (`estimated_minutes` BETWEEN 1 AND 120)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. Learner preferences (profile page + settings page)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_preferences` (
  `user_id`               BIGINT UNSIGNED NOT NULL,
  -- Learning (profile page)
  `main_course_id`        BIGINT UNSIGNED NULL,
  `daily_goal_minutes`    TINYINT UNSIGNED NOT NULL DEFAULT 30,
  `learning_method`       ENUM('visual','interactive','reading','listening','mixed') NOT NULL DEFAULT 'mixed',
  -- Accessibility (profile page)
  `captions`              ENUM('always','audio','off') NOT NULL DEFAULT 'always',
  `visual_notifications`  TINYINT(1) NOT NULL DEFAULT 0,
  `communication`         SET('sign','text','speech','visual') NOT NULL DEFAULT '',
  -- Settings page
  `text_size`             ENUM('normal','large') NOT NULL DEFAULT 'normal',
  `reduce_motion`         ENUM('system','reduce') NOT NULL DEFAULT 'system',
  `notify_lessons`        TINYINT(1) NOT NULL DEFAULT 1,
  `daily_reminder`        TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `chk_pref_goal` CHECK (`daily_goal_minutes` BETWEEN 5 AND 90),
  CONSTRAINT `fk_prefs_user`   FOREIGN KEY (`user_id`)        REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_prefs_course` FOREIGN KEY (`main_course_id`) REFERENCES `courses` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Extra courses a learner said they are interested in (profile page "additional languages")
CREATE TABLE IF NOT EXISTS `user_course_interests` (
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `course_id`  BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `course_id`),
  KEY `idx_uci_course` (`course_id`),
  CONSTRAINT `fk_uci_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_uci_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. Learner progress
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `enrollments` (
  `user_id`          BIGINT UNSIGNED NOT NULL,
  `course_id`        BIGINT UNSIGNED NOT NULL,
  `enrolled_at`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_lesson_id`   BIGINT UNSIGNED NULL,                   -- current learning position
  `last_activity_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `course_id`),
  KEY `idx_enroll_course` (`course_id`),
  KEY `idx_enroll_recent` (`user_id`, `last_activity_at`),
  CONSTRAINT `fk_enroll_user`   FOREIGN KEY (`user_id`)        REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enroll_course` FOREIGN KEY (`course_id`)      REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enroll_lesson` FOREIGN KEY (`last_lesson_id`) REFERENCES `lessons` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `lesson_progress` (
  `user_id`       BIGINT UNSIGNED NOT NULL,
  `lesson_id`     BIGINT UNSIGNED NOT NULL,
  `course_id`     BIGINT UNSIGNED NOT NULL,
  `status`        ENUM('in_progress','completed') NOT NULL DEFAULT 'in_progress',
  `minutes_spent` SMALLINT UNSIGNED NOT NULL DEFAULT 0,      -- measured by the server (started_at -> completed_at), capped
  `started_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at`  DATETIME NULL,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `lesson_id`),
  KEY `idx_lp_user_course` (`user_id`, `course_id`, `status`),
  KEY `idx_lp_completed` (`completed_at`),
  KEY `idx_lp_user_completed` (`user_id`, `completed_at`),
  CONSTRAINT `fk_lp_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_lp_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_lp_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `module_completions` (
  `user_id`      BIGINT UNSIGNED NOT NULL,
  `module_id`    BIGINT UNSIGNED NOT NULL,
  `course_id`    BIGINT UNSIGNED NOT NULL,
  `completed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `module_id`),
  KEY `idx_mc_course` (`course_id`),
  CONSTRAINT `fk_mc_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mc_module` FOREIGN KEY (`module_id`) REFERENCES `course_modules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mc_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `course_completions` (
  `user_id`      BIGINT UNSIGNED NOT NULL,
  `course_id`    BIGINT UNSIGNED NOT NULL,
  `completed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `course_id`),
  KEY `idx_cc_course` (`course_id`),
  KEY `idx_cc_completed` (`completed_at`),
  CONSTRAINT `fk_cc_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cc_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. Activity feed + notifications
--    Titles are stored as a snapshot, so history still reads correctly if a course is renamed or deleted.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_activities` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `type`       ENUM('course_enrolled','lesson_started','lesson_completed','module_completed','course_completed','password_changed','translator_typed','translator_searched','translator_played','translator_saved') NOT NULL,
  `title`      VARCHAR(160) NOT NULL,
  `meta`       VARCHAR(160) NOT NULL DEFAULT '',
  `course_id`  BIGINT UNSIGNED NULL,
  `lesson_id`  BIGINT UNSIGNED NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_user` (`user_id`, `created_at`),
  KEY `idx_activity_recent` (`created_at`),
  CONSTRAINT `fk_uact_user`   FOREIGN KEY (`user_id`)   REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_uact_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_uact_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `icon`       ENUM('unlock','flame','check','mail') NOT NULL DEFAULT 'check',
  `title`      VARCHAR(120) NOT NULL,
  `message`    VARCHAR(300) NOT NULL,
  `is_read`    TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_user` (`user_id`, `is_read`, `created_at`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. Sign dictionary + saved translator phrases (per-user data that used to live in localStorage)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `dictionary_signs` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `word`       VARCHAR(60) NOT NULL,
  `topic`      VARCHAR(40) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_signs_word_topic` (`word`, `topic`),
  KEY `idx_signs_topic` (`topic`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `user_sign_favorites` (
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `sign_id`    INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `sign_id`),
  CONSTRAINT `fk_fav_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fav_sign` FOREIGN KEY (`sign_id`) REFERENCES `dictionary_signs` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `saved_phrases` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    BIGINT UNSIGNED NOT NULL,
  `phrase`     VARCHAR(60) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_phrase_user` (`user_id`, `phrase`),
  CONSTRAINT `fk_phrase_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. Reference data: the three roles and what each may do (this is configuration, not demo data)
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `roles` (`id`, `slug`, `name`, `description`) VALUES
  (1, 'superadmin', 'Superadmin', 'Full access to the entire platform.'),
  (2, 'admin',      'Admin',      'Can create and manage courses and learning content. Cannot manage users or roles.'),
  (3, 'user',       'User',       'Learner: browses courses and completes lessons.');

INSERT IGNORE INTO `permissions` (`slug`, `description`) VALUES
  ('learn.use',          'Browse published courses, enrol, complete lessons and track progress'),
  ('course.read_drafts', 'See unpublished (draft) courses'),
  ('course.create',      'Create and add new courses'),
  ('course.update',      'Edit existing courses, modules and lessons'),
  ('course.publish',     'Publish courses and move them back to draft'),
  ('course.delete',      'Delete courses'),
  ('dashboard.platform', 'See platform-wide course statistics on the dashboard'),
  ('dashboard.users',    'See platform-wide user statistics and activity on the dashboard'),
  ('user.manage',        'List users, suspend or reactivate accounts'),
  ('user.change_role',   'Change a user''s role (including promoting users to admin)'),
  ('admin.create',       'Create additional admin accounts');

-- superadmin: everything
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
  SELECT 1, `id` FROM `permissions`;
-- admin: manage courses + see drafts + course-level platform stats. User and role management stays superadmin-only.
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
  SELECT 2, `id` FROM `permissions` WHERE `slug` IN ('learn.use', 'course.read_drafts', 'course.create', 'course.update', 'course.publish', 'dashboard.platform');
-- user: learn only
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
  SELECT 3, `id` FROM `permissions` WHERE `slug` IN ('learn.use');


-- Upgrading databases: user_preferences already existed, so its course foreign key is added here when missing.
SET @fk := (SELECT COUNT(*) FROM information_schema.table_constraints
            WHERE constraint_schema = DATABASE() AND table_name = 'user_preferences' AND constraint_name = 'fk_prefs_course');
SET @col := (SELECT COUNT(*) FROM information_schema.columns
            WHERE table_schema = DATABASE() AND table_name = 'user_preferences' AND column_name = 'main_course_id');
SET @sql := IF(@fk = 0 AND @col = 1,
  'ALTER TABLE `user_preferences` ADD CONSTRAINT `fk_prefs_course` FOREIGN KEY (`main_course_id`) REFERENCES `courses` (`id`) ON DELETE SET NULL',
  'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

INSERT IGNORE INTO `schema_version` (`version`, `note`) VALUES (2, 'Roles/RBAC, courses, enrollments, progress, activities');
