CREATE TABLE role (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE user_role (
    user_id BIGINT NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES role(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

INSERT INTO role (id, name)
VALUES
    (1, 'USER'),
    (2, 'ADMIN');

INSERT INTO user_role (user_id, role_id)
SELECT id, 1 FROM user_account;

INSERT INTO user_role (user_id, role_id)
SELECT id, 2 FROM user_account
WHERE admin = TRUE;

SELECT setval(pg_get_serial_sequence('role', 'id'), (SELECT MAX(id) FROM role));