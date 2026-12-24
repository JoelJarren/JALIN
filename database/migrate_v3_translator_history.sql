-- Extend the activity feed for translator actions. Existing rows are preserved.
ALTER TABLE `user_activities` MODIFY COLUMN `type` ENUM(
  'course_enrolled','lesson_started','lesson_completed','module_completed','course_completed',
  'password_changed','translator_typed','translator_searched','translator_played','translator_saved'
) NOT NULL;
