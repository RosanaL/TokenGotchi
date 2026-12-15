-- TokenGotchi v1. Local projection only. Open a separate SQLite file per Orca
-- workspace. Enable foreign_keys on EVERY connection. Times are Unix ms.
PRAGMA foreign_keys = ON;
PRAGMA recursive_triggers = ON;
BEGIN IMMEDIATE;

CREATE TABLE workspace (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  host_key TEXT NOT NULL,
  orca_workspace TEXT NOT NULL, -- opaque selector, e.g. folder:<id>
  name TEXT NOT NULL
) STRICT;

-- Stable companion identity survives model changes and new conversations.
CREATE TABLE pets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 32),
  species TEXT NOT NULL,
  role TEXT NOT NULL,
  personality TEXT,
  orca_bot_id TEXT UNIQUE,
  default_agent TEXT NOT NULL,
  default_model TEXT,
  resting INTEGER NOT NULL DEFAULT 0 CHECK (resting IN (0,1)),
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets,
  orca_session_id TEXT UNIQUE, -- null while launching
  worktree TEXT NOT NULL,
  agent TEXT NOT NULL,
  model TEXT,
  account_ref TEXT, -- opaque local account alias, never a credential
  started_at INTEGER NOT NULL,
  ended_at INTEGER CHECK (ended_at >= started_at)
) STRICT;
CREATE INDEX pet_sessions ON sessions(pet_id,ended_at);

-- Upsert only fresher observations. No row means unknown, not idle.
CREATE TABLE session_status (
  session_id TEXT PRIMARY KEY REFERENCES sessions,
  state TEXT CHECK (state IN ('working','blocked','waiting','done')),
  tool_name TEXT,
  attention_reason TEXT,
  context_used INTEGER CHECK (context_used >= 0),
  context_limit INTEGER CHECK (context_limit > 0),
  observed_at INTEGER NOT NULL
) STRICT;
CREATE TRIGGER prevent_stale_status BEFORE UPDATE ON session_status
WHEN NEW.observed_at < OLD.observed_at BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions,
  source_id TEXT,
  author TEXT NOT NULL CHECK (author IN ('user','assistant','tool','system')),
  body TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  UNIQUE(session_id,source_id)
) STRICT;
CREATE INDEX chat_history ON messages(session_id,sent_at);

-- Local lifecycle labels. Preserve raw Orca IDs separately, map in adapter.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  orca_run_id TEXT UNIQUE,
  coordinator_session TEXT REFERENCES sessions,
  objective TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE tasks (
  run_id TEXT NOT NULL REFERENCES runs,
  id TEXT NOT NULL,
  orca_task_id TEXT,
  spec TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','running','blocked','done','failed','cancelled')),
  result_summary TEXT,
  PRIMARY KEY(run_id,id),
  UNIQUE(run_id,orca_task_id)
) STRICT;

CREATE TABLE dependencies (
  run_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  requires_id TEXT NOT NULL,
  PRIMARY KEY(run_id,task_id,requires_id),
  FOREIGN KEY(run_id,task_id) REFERENCES tasks,
  FOREIGN KEY(run_id,requires_id) REFERENCES tasks
) STRICT;
CREATE TRIGGER acyclic BEFORE INSERT ON dependencies BEGIN
  WITH RECURSIVE upstream(id) AS (
    SELECT NEW.requires_id UNION
    SELECT d.requires_id FROM dependencies d JOIN upstream u ON d.task_id=u.id
    WHERE d.run_id=NEW.run_id
  )
  SELECT RAISE(ABORT,'dependency cycle') FROM upstream WHERE id=NEW.task_id;
END;
CREATE TRIGGER edge_immutable BEFORE UPDATE ON dependencies BEGIN
  SELECT RAISE(ABORT,'delete and insert dependency instead');
END;
CREATE VIEW ready_tasks AS
SELECT t.* FROM tasks t WHERE t.state='pending' AND NOT EXISTS (
  SELECT 1 FROM dependencies d JOIN tasks p ON p.run_id=d.run_id AND p.id=d.requires_id
  WHERE d.run_id=t.run_id AND d.task_id=t.id AND p.state <> 'done'
);

-- Each retry can use a fresh worker/session. Keep test results per attempt.
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  session_id TEXT NOT NULL REFERENCES sessions,
  orca_worker_id TEXT,
  started_at INTEGER NOT NULL,
  ended_at INTEGER CHECK (ended_at >= started_at),
  tests_total INTEGER CHECK (tests_total >= 0),
  tests_passed INTEGER CHECK (tests_total IS NOT NULL AND tests_passed BETWEEN 0 AND tests_total OR tests_passed IS NULL),
  FOREIGN KEY(run_id,task_id) REFERENCES tasks
) STRICT;

-- Provider observations are shared across pets, independent of food grants.
CREATE TABLE rate_windows (
  provider TEXT NOT NULL,
  account_ref TEXT NOT NULL,
  bucket TEXT NOT NULL,
  window_minutes INTEGER NOT NULL CHECK (window_minutes > 0),
  used_percent REAL NOT NULL CHECK (used_percent BETWEEN 0 AND 100),
  resets_at INTEGER,
  observed_at INTEGER NOT NULL,
  PRIMARY KEY(provider,account_ref,bucket,window_minutes)
) STRICT;

-- Local discretionary token budget, not billing. One idempotency key per
-- grant/feed/turn. Actual usage can exceed a grant, so record debt honestly.
CREATE TABLE budget_events (
  event_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('grant','feed','usage')),
  pet_id TEXT REFERENCES pets,
  session_id TEXT REFERENCES sessions,
  food TEXT,
  tokens INTEGER NOT NULL CHECK (tokens > 0),
  created_at INTEGER NOT NULL,
  CHECK (
    (kind='grant' AND pet_id IS NULL AND session_id IS NULL AND food IS NULL) OR
    (kind='feed' AND pet_id IS NOT NULL AND session_id IS NULL AND food IS NOT NULL) OR
    (kind='usage' AND pet_id IS NULL AND session_id IS NOT NULL AND food IS NULL)
  )
) STRICT;
CREATE VIEW pantry AS
SELECT coalesce(sum(CASE kind WHEN 'grant' THEN tokens WHEN 'feed' THEN -tokens ELSE 0 END),0) AS available
FROM budget_events;
CREATE VIEW pet_balances AS
SELECT p.id AS pet_id,coalesce(sum(e.delta),0) AS remaining FROM pets p LEFT JOIN (
  SELECT pet_id,tokens AS delta FROM budget_events WHERE kind='feed'
  UNION ALL
  SELECT s.pet_id,-b.tokens FROM budget_events b JOIN sessions s ON s.id=b.session_id
  WHERE b.kind='usage'
) e ON e.pet_id=p.id GROUP BY p.id;
CREATE TRIGGER check_budget BEFORE INSERT ON budget_events BEGIN
  SELECT RAISE(ABORT,'duplicate budget event') WHERE EXISTS
    (SELECT 1 FROM budget_events WHERE event_id=NEW.event_id);
  SELECT RAISE(ABORT,'insufficient pantry') WHERE NEW.kind='feed'
    AND NEW.tokens > (SELECT available FROM pantry);
END;
CREATE TRIGGER session_owner_fixed BEFORE UPDATE OF pet_id ON sessions
WHEN NEW.pet_id <> OLD.pet_id BEGIN SELECT RAISE(ABORT,'fixed session owner'); END;
CREATE TRIGGER budget_no_update BEFORE UPDATE ON budget_events BEGIN
  SELECT RAISE(ABORT,'immutable budget event');
END;
CREATE TRIGGER budget_no_delete BEFORE DELETE ON budget_events BEGIN
  SELECT RAISE(ABORT,'immutable budget event');
END;
PRAGMA user_version = 1;
COMMIT;
