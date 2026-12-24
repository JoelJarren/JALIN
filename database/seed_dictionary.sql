-- =====================================================================
-- OPTIONAL reference vocabulary for the Sign Dictionary page.
-- These are plain dictionary words (not statistics or user data). Import after database/jalin.sql.
-- Safe to re-run (INSERT IGNORE on the unique word+topic key). Add or remove words freely.
-- =====================================================================
USE `jalin_db`;
SET NAMES utf8mb4;

INSERT IGNORE INTO `dictionary_signs` (`word`, `topic`) VALUES
  ('Hello', 'Greetings'), ('Thank you', 'Greetings'), ('Please', 'Greetings'), ('Goodbye', 'Greetings'),
  ('Mother', 'Family'), ('Father', 'Family'), ('Sister', 'Family'), ('Brother', 'Family'),
  ('One', 'Numbers'), ('Two', 'Numbers'), ('Three', 'Numbers'), ('Ten', 'Numbers'),
  ('Teacher', 'Classroom'), ('Book', 'Classroom'), ('Write', 'Classroom'),
  ('Happy', 'Feelings'), ('Sad', 'Feelings'), ('Tired', 'Feelings');
