# Changelog

## 1.0.1-beta - 2026-01-26
- Added SQLite schema versioning and migration flow at startup.
- Store migration SQL in `src-tauri/migrations` and initialize via migration scripts.
- Directory-based DB selection now defaults to `lingoengineer.db` with reuse/upgrade handling.
