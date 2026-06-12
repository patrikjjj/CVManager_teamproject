-- CVM-043: track tokens consumed by each AI call and back the admin-configurable limits.

CREATE TABLE ai_token_usage (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES user_account(id),
    action_type VARCHAR(100) NOT NULL,
    model VARCHAR(200) NOT NULL,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    cv_id BIGINT NULL REFERENCES cv(id),
    status VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ai_token_usage_user_id ON ai_token_usage(user_id);
CREATE INDEX idx_ai_token_usage_created_at ON ai_token_usage(created_at);

-- Seed the admin-configurable tracking settings. ON CONFLICT keeps descriptions current
-- without overwriting a value an admin has already set.
INSERT INTO app_setting (setting_key, setting_value, description)
VALUES
    ('ai.tokenTracking.enabled', 'true',
        'Records the tokens each AI call consumes and enforces the limits below.'),
    ('ai.tokenLimit.mode', 'soft',
        'What happens when a limit is reached: ''hard'' rejects the call, ''soft'' allows it but flags it.'),
    ('ai.tokenLimit.period', 'monthly',
        'The window over which token usage is measured before it resets: ''daily'' or ''monthly''.'),
    ('ai.tokenLimit.perUser', '0',
        'Maximum tokens a single user may consume per period. 0 means no per-user limit.'),
    ('ai.tokenLimit.global', '0',
        'Maximum tokens all users combined may consume per period. 0 means no global limit.')
ON CONFLICT (setting_key) DO UPDATE
SET description = EXCLUDED.description;
