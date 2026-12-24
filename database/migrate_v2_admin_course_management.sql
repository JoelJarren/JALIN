-- Grant the existing course update permission to admins, as required for course and learning content management.
-- This does not grant user, role, or admin account management.
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.slug = 'course.update' WHERE r.slug = 'admin';
