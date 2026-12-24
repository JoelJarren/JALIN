-- Allow admins and superadmins to change course publication status.
INSERT IGNORE INTO permissions (slug, description)
VALUES ('course.publish', 'Publish courses and move them back to draft');
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug = 'course.publish'
WHERE r.slug IN ('admin', 'superadmin');
