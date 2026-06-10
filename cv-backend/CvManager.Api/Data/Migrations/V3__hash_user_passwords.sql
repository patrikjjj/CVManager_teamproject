ALTER TABLE user_account RENAME COLUMN password TO password_hash;

UPDATE user_account
SET password_hash = 'AQAAAAIAAYagAAAAEKLOTn/Nm+LhiY5wGvBfiAqXxoOCk20X8vBxNKCMIDNHx6VBuRXIzbJ2tqsM9baYkQ=='
WHERE email = 'admin@example.com'
  AND password_hash = 'admin123';

UPDATE user_account
SET password_hash = 'AQAAAAIAAYagAAAAED91/miJKF1SrK26XrMwyZCQHujZZ+nBv+IYbNApmBuIJs5xwQM5/o2ojXfCgVh0cA=='
WHERE email IN ('alice@example.com', 'bob@example.com')
  AND password_hash = 'user123';
