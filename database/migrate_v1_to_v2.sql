-- =====================================================================
-- JALIN — upgrade a version-1 database (roles learner/editor/admin, languages/modules tables) to version 2.
--
-- ORDER:  1) this file   2) database/jalin.sql   3) (optional) database/seed_dictionary.sql
--
-- NON-DESTRUCTIVE: nothing is dropped. Old learning tables are renamed to legacy_v1_<name> so you can inspect
-- them and delete them yourself later. Accounts, profiles, preferences and notifications are kept.
-- Role mapping (old -> new):   admin -> superadmin,   editor -> admin,   learner -> user
-- Safe to re-run: every step checks the current state first.
-- =====================================================================
USE `jalin_db`;
SET NAMES utf8mb4;

-- 1. Roles table (same definition as jalin.sql) --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id`          TINYINT UNSIGNED NOT NULL,
  `slug`        VARCHAR(20) NOT NULL,
  `name`        VARCHAR(40) NOT NULL,
  `description` VARCHAR(200) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB;

INSERT IGNORE INTO `roles` (`id`, `slug`, `name`, `description`) VALUES
  (1, 'superadmin', 'Superadmin', 'Full access to the entire platform.'),
  (2, 'admin',      'Admin',      'Can create and add new courses. Cannot edit or delete existing courses, or manage users.'),
  (3, 'user',       'User',       'Learner: browses courses and completes lessons.');

-- 2. users.role (enum) -> users.role_id ----------------------------------------------------------------------
SET @has_old := (SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'role');

SET @sql := IF(@has_old = 1, 'ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role_id` TINYINT UNSIGNED NOT NULL DEFAULT 3 AFTER `password_hash`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql := IF(@has_old = 1, 'UPDATE `users` SET `role_id` = CASE `role` WHEN ''admin'' THEN 1 WHEN ''editor'' THEN 2 ELSE 3 END', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql := IF(@has_old = 1, 'ALTER TABLE `users` DROP INDEX IF EXISTS `idx_users_role`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql := IF(@has_old = 1, 'ALTER TABLE `users` DROP COLUMN `role`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @fk := (SELECT COUNT(*) FROM information_schema.table_constraints
            WHERE constraint_schema = DATABASE() AND table_name = 'users' AND constraint_name = 'fk_users_role');
SET @sql := IF(@fk = 0,
  'ALTER TABLE `users` ADD KEY `idx_users_role` (`role_id`), ADD KEY `idx_users_created` (`created_at`), ADD CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE RESTRICT',
  'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 3. user_preferences: main language -> main course ------------------------------------------------------------
SET @sql := IF((SELECT COUNT(*) FROM information_schema.table_constraints
                WHERE constraint_schema = DATABASE() AND table_name = 'user_preferences' AND constraint_name = 'fk_prefs_language') = 1,
  'ALTER TABLE `user_preferences` DROP FOREIGN KEY `fk_prefs_language`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'user_preferences' AND column_name = 'main_language_id') = 1,
  'ALTER TABLE `user_preferences` DROP COLUMN `main_language_id`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

ALTER TABLE `user_preferences` ADD COLUMN IF NOT EXISTS `main_course_id` BIGINT UNSIGNED NULL AFTER `user_id`;

-- 4. Park the version-1 learning tables (renamed, not dropped) ---------------------------------------------------
-- v1 "lessons" is only parked when it still has the v1 layout (it has an is_optional column).
SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                WHERE table_schema = DATABASE() AND table_name = 'lessons' AND column_name = 'is_optional') = 1,
  'RENAME TABLE `lessons` TO `legacy_v1_lessons`', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

RENAME TABLE IF EXISTS
  `languages`            TO `legacy_v1_languages`,
  `learning_levels`      TO `legacy_v1_learning_levels`,
  `modules`              TO `legacy_v1_modules`,
  `lesson_contents`      TO `legacy_v1_lesson_contents`,
  `quizzes`              TO `legacy_v1_quizzes`,
  `quiz_questions`       TO `legacy_v1_quiz_questions`,
  `quiz_options`         TO `legacy_v1_quiz_options`,
  `user_lesson_progress` TO `legacy_v1_user_lesson_progress`,
  `user_module_progress` TO `legacy_v1_user_module_progress`,
  `quiz_attempts`        TO `legacy_v1_quiz_attempts`,
  `user_daily_activity`  TO `legacy_v1_user_daily_activity`,
  `daily_challenges`     TO `legacy_v1_daily_challenges`,
  `activity_log`         TO `legacy_v1_activity_log`,
  `user_languages`       TO `legacy_v1_user_languages`,
  `achievements`         TO `legacy_v1_achievements`,
  `user_achievements`    TO `legacy_v1_user_achievements`;

SELECT 'Migration finished. Now import database/jalin.sql.' AS next_step;
