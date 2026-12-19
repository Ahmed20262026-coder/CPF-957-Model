-- Sites supplies the authenticated user ID. Email is a display value only.
CREATE TABLE order_members (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('pending','technician','engineer','supervisor','warehouse','procurement','admin')),
  joined TEXT NOT NULL,
  role_token TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE order_access_log (
  seq INTEGER PRIMARY KEY,
  at_time TEXT NOT NULL,
  actor TEXT NOT NULL REFERENCES order_members(id),
  actor_email TEXT NOT NULL,
  subject TEXT NOT NULL REFERENCES order_members(id),
  subject_email TEXT NOT NULL,
  previous_role TEXT,
  new_role TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE order_requests (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES order_members(id),
  created TEXT NOT NULL,
  version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Submitted','Reviewed','Approved','Allocated','Ordered','Fulfilled','Returned','Rejected')),
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  attachment TEXT,
  file_key TEXT,
  file_type TEXT,
  file_size INTEGER,
  revision INTEGER NOT NULL CHECK (revision > 0),
  change_token TEXT NOT NULL,
  CHECK ((attachment IS NULL AND file_key IS NULL AND file_type IS NULL AND file_size IS NULL)
    OR (attachment IS NOT NULL AND file_key IS NOT NULL AND file_type IS NOT NULL AND file_size IS NOT NULL AND file_size BETWEEN 1 AND 2097152))
);
--> statement-breakpoint
CREATE INDEX order_requests_owner ON order_requests(user_id,created);
--> statement-breakpoint
CREATE INDEX order_requests_status ON order_requests(status,created);
--> statement-breakpoint
CREATE TABLE order_events (
  request_id TEXT NOT NULL REFERENCES order_requests(id),
  revision INTEGER NOT NULL,
  at_time TEXT NOT NULL,
  actor TEXT NOT NULL REFERENCES order_members(id),
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT NOT NULL,
  PRIMARY KEY (request_id,revision)
);
