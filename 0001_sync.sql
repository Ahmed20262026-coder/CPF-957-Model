CREATE TABLE IF NOT EXISTS order_sync (
 user_id TEXT NOT NULL REFERENCES order_members(id),
 scope TEXT NOT NULL,
 revision TEXT NOT NULL,
 payload TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
);
