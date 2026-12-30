CREATE TABLE IF NOT EXISTS registrations(row_number INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,full_name TEXT NOT NULL,grade_level TEXT NOT NULL,section TEXT NOT NULL,contact TEXT NOT NULL,facebook_user TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'verified' CHECK(status IN('verified','spam')),created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_registrations_created_at ON registrations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_status_created_at ON registrations(status,created_at DESC);
CREATE TABLE IF NOT EXISTS admin_login_attempts(id INTEGER PRIMARY KEY AUTOINCREMENT,ip_hash TEXT NOT NULL,attempted_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_ip_time ON admin_login_attempts(ip_hash,attempted_at);
