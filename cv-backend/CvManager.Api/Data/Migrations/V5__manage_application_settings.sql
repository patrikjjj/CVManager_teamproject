INSERT INTO app_setting (setting_key, setting_value, description)
VALUES
    ('application.displayName', 'CV Manager', 'The name shown in the application shell.')
ON CONFLICT (setting_key) DO UPDATE
SET description = EXCLUDED.description;

INSERT INTO app_setting (setting_key, setting_value, description)
VALUES
    (
        'ai.enabled',
        COALESCE(
            (SELECT setting_value FROM app_setting WHERE setting_key = 'ai.mockProviderEnabled'),
            'true'
        ),
        'Controls whether users can run AI suggestion actions.'
    )
ON CONFLICT (setting_key) DO UPDATE
SET description = EXCLUDED.description;

INSERT INTO app_setting (setting_key, setting_value, description)
VALUES
    ('cv.maxPerUser', '5', 'Maximum number of CVs each user can keep.')
ON CONFLICT (setting_key) DO UPDATE
SET description = EXCLUDED.description;

DELETE FROM app_setting
WHERE setting_key IN ('admin.email', 'ai.mockProviderEnabled');
