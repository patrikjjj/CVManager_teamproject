-- Ensure administrators do not also carry the USER role.
-- Admin users are represented by the ADMIN role only.
DELETE FROM user_role user_roles
USING user_role admin_assignments, role assigned_role, role admin_role
WHERE user_roles.user_id = admin_assignments.user_id
  AND user_roles.role_id = assigned_role.id
  AND admin_assignments.role_id = admin_role.id
  AND assigned_role.name = 'USER'
  AND admin_role.name = 'ADMIN';
