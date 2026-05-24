use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

const DEFAULT_DB_FILENAME: &str = "lingoengineer.db";
const LEGACY_DB_FILENAME: &str = "lingoengineer.sqlite";
const CURRENT_SCHEMA_VERSION: i64 = 3;
const MIGRATIONS: &[(i64, &str)] = &[
  (1, include_str!("../migrations/001_init.sql")),
  (2, include_str!("../migrations/002_glossary_terms.sql")),
  (3, include_str!("../migrations/003_word_morphology.sql")),
];

#[derive(Default)]
struct AppState {
  db_path: Mutex<Option<PathBuf>>,
}

#[derive(Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
  db_path: Option<String>,
}

#[derive(Debug)]
enum DbInitStatus {
  Reused,
  Created,
  Recreated,
  Migrated,
}

impl DbInitStatus {
  fn as_str(&self) -> &'static str {
    match self {
      DbInitStatus::Reused => "reused",
      DbInitStatus::Created => "created",
      DbInitStatus::Recreated => "recreated",
      DbInitStatus::Migrated => "migrated",
    }
  }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct DbInitResult {
  path: String,
  status: String,
  reason: Option<String>,
}

#[derive(Debug)]
enum SchemaError {
  SchemaMismatch,
  MigrationFailed,
  VersionTooNew,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct WordDetail {
  word: String,
  phonetic: String,
  definition: String,
  example: String,
  translation: String,
  part_of_speech: Option<String>,
  tense: Option<String>,
  grammatical_number: Option<String>,
  lemma: Option<String>,
  morphology: Option<String>,
  saved_at: Option<i64>,
  complexity: i64,
  proficiency: i64,
  tags: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct GlossaryTerm {
  zh: String,
  en: String,
}

fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
  let base = tauri::api::path::app_config_dir(&app.config())
    .ok_or_else(|| "Failed to resolve app config directory".to_string())?;
  Ok(base.join("lingoengineer.json"))
}

fn load_config(app: &AppHandle) -> AppConfig {
  let path = match config_file_path(app) {
    Ok(path) => path,
    Err(_) => return AppConfig::default(),
  };
  let content = std::fs::read_to_string(path);
  if let Ok(content) = content {
    if let Ok(config) = serde_json::from_str::<AppConfig>(&content) {
      return config;
    }
  }
  AppConfig::default()
}

fn save_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
  let path = config_file_path(app)?;
  ensure_parent_dir(&path)?;
  let data = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
  std::fs::write(path, data).map_err(|e| e.to_string())?;
  Ok(())
}

fn resolve_db_path(app: &AppHandle, path: Option<String>) -> Result<PathBuf, String> {
  if let Some(path) = path {
    return normalize_db_path(PathBuf::from(path));
  }
  let config = load_config(app);
  if let Some(path) = config.db_path {
    return normalize_db_path(PathBuf::from(path));
  }
  let base = tauri::api::path::app_data_dir(&app.config())
    .ok_or_else(|| "Failed to resolve app data directory".to_string())?;
  let default_path = base.join(DEFAULT_DB_FILENAME);
  if !default_path.exists() {
    let legacy_path = base.join(LEGACY_DB_FILENAME);
    if legacy_path.exists() {
      return Ok(legacy_path);
    }
  }
  Ok(default_path)
}

fn normalize_db_path(path: PathBuf) -> Result<PathBuf, String> {
  if path.exists() {
    if path.is_dir() {
      return Ok(path.join(DEFAULT_DB_FILENAME));
    }
    return Ok(path);
  }
  if has_db_extension(&path) {
    return Ok(path);
  }
  Ok(path.join(DEFAULT_DB_FILENAME))
}

fn has_db_extension(path: &Path) -> bool {
  match path.extension().and_then(|ext| ext.to_str()) {
    Some(ext) => matches!(ext.to_lowercase().as_str(), "db" | "sqlite" | "sqlite3"),
    None => false,
  }
}

fn ensure_parent_dir(path: &Path) -> Result<(), String> {
  if let Some(parent) = path.parent() {
    std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  Ok(())
}

fn open_connection(path: &Path) -> Result<Connection, String> {
  let conn = Connection::open(path).map_err(|e| e.to_string())?;
  conn.pragma_update(None, "journal_mode", "WAL")
    .map_err(|e| e.to_string())?;
  Ok(conn)
}

fn table_exists(conn: &Connection, name: &str) -> Result<bool, String> {
  let mut stmt = conn
    .prepare("SELECT COUNT(1) FROM sqlite_master WHERE type = 'table' AND name = ?1")
    .map_err(|e| e.to_string())?;
  let count: i64 = stmt.query_row(params![name], |row| row.get(0)).map_err(|e| e.to_string())?;
  Ok(count > 0)
}

fn table_columns(conn: &Connection, name: &str) -> Result<Vec<String>, String> {
  let sql = format!("PRAGMA table_info({})", name);
  let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map([], |row| row.get::<_, String>(1))
    .map_err(|e| e.to_string())?;
  let mut cols = Vec::new();
  for row in rows {
    cols.push(row.map_err(|e| e.to_string())?);
  }
  Ok(cols)
}

fn columns_ok(conn: &Connection, name: &str, expected: &[&str]) -> Result<bool, String> {
  let cols = table_columns(conn, name)?;
  Ok(expected.iter().all(|col| cols.contains(&col.to_string())))
}

fn schema_matches(conn: &Connection) -> Result<bool, String> {
  let settings_expected = ["key", "value"];
  let vocab_expected = [
    "word",
    "phonetic",
    "definition",
    "example",
    "translation",
    "part_of_speech",
    "tense",
    "grammatical_number",
    "lemma",
    "morphology",
    "complexity",
    "proficiency",
    "tags",
    "saved_at",
  ];

  let glossary_expected = ["zh", "en", "created_at"];

  let settings_ok = table_exists(conn, "settings")? && columns_ok(conn, "settings", &settings_expected)?;
  let vocab_ok = table_exists(conn, "vocabulary")? && columns_ok(conn, "vocabulary", &vocab_expected)?;
  let glossary_ok = table_exists(conn, "glossary_terms")? && columns_ok(conn, "glossary_terms", &glossary_expected)?;

  Ok(settings_ok && vocab_ok && glossary_ok)
}

fn get_db_version(conn: &Connection) -> Result<Option<i64>, String> {
  if !table_exists(conn, "schema_version")? {
    return Ok(None);
  }
  let mut stmt = conn
    .prepare("SELECT version FROM schema_version ORDER BY version DESC LIMIT 1")
    .map_err(|e| e.to_string())?;
  let mut rows = stmt.query([]).map_err(|e| e.to_string())?;
  if let Some(row) = rows.next().map_err(|e| e.to_string())? {
    let version: i64 = row.get(0).map_err(|e| e.to_string())?;
    return Ok(Some(version));
  }
  Ok(None)
}

fn set_db_version(conn: &Connection, version: i64) -> Result<(), String> {
  conn
    .execute("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)", [])
    .map_err(|e| e.to_string())?;
  conn
    .execute("DELETE FROM schema_version", [])
    .map_err(|e| e.to_string())?;
  conn
    .execute("INSERT INTO schema_version (version) VALUES (?1)", params![version])
    .map_err(|e| e.to_string())?;
  Ok(())
}

fn apply_migrations(conn: &Connection, from_version: i64) -> Result<i64, String> {
  let mut current = from_version;
  for (version, sql) in MIGRATIONS {
    if *version > current {
      conn.execute_batch(sql).map_err(|e| e.to_string())?;
      set_db_version(conn, *version)?;
      current = *version;
    }
  }
  Ok(current)
}

fn ensure_schema_version(conn: &Connection, version: Option<i64>) -> Result<DbInitStatus, SchemaError> {
  if let Some(version) = version {
    if version > CURRENT_SCHEMA_VERSION {
      return Err(SchemaError::VersionTooNew);
    }
    if version == CURRENT_SCHEMA_VERSION {
      if schema_matches(conn).unwrap_or(false) {
        return Ok(DbInitStatus::Reused);
      }
      return Err(SchemaError::SchemaMismatch);
    }
    let new_version = apply_migrations(conn, version).map_err(|_| SchemaError::MigrationFailed)?;
    if new_version != CURRENT_SCHEMA_VERSION {
      return Err(SchemaError::MigrationFailed);
    }
    if !schema_matches(conn).unwrap_or(false) {
      return Err(SchemaError::SchemaMismatch);
    }
    return Ok(DbInitStatus::Migrated);
  }

  if schema_matches(conn).unwrap_or(false) {
    set_db_version(conn, CURRENT_SCHEMA_VERSION).map_err(|_| SchemaError::MigrationFailed)?;
    return Ok(DbInitStatus::Reused);
  }
  let new_version = apply_migrations(conn, 0).map_err(|_| SchemaError::MigrationFailed)?;
  if new_version != CURRENT_SCHEMA_VERSION {
    return Err(SchemaError::MigrationFailed);
  }
  if !schema_matches(conn).unwrap_or(false) {
    return Err(SchemaError::SchemaMismatch);
  }
  Ok(DbInitStatus::Migrated)
}

fn recreate_db(path: &Path) -> Result<(), String> {
  if path.exists() {
    if path.is_dir() {
      return Err("Database path points to a directory".to_string());
    }
    std::fs::remove_file(path).map_err(|e| e.to_string())?;
  }
  ensure_parent_dir(path)?;
  let conn = open_connection(path)?;
  let version = apply_migrations(&conn, 0)?;
  if version != CURRENT_SCHEMA_VERSION {
    return Err("Failed to initialize database schema".to_string());
  }
  Ok(())
}

fn ensure_db_ready(path: &Path) -> Result<(DbInitStatus, Option<String>), String> {
  if !path.exists() {
    ensure_parent_dir(path)?;
    let conn = open_connection(path)?;
    let version = apply_migrations(&conn, 0)?;
    if version != CURRENT_SCHEMA_VERSION {
      return Err("Failed to initialize database schema".to_string());
    }
    return Ok((DbInitStatus::Created, Some("missing_file".to_string())));
  }
  if path.is_dir() {
    return Err("Database path points to a directory".to_string());
  }
  let conn = match open_connection(path) {
    Ok(conn) => conn,
    Err(_) => {
      recreate_db(path)?;
      return Ok((DbInitStatus::Recreated, Some("corrupt".to_string())));
    }
  };
  let version = get_db_version(&conn)?;
  match ensure_schema_version(&conn, version) {
    Ok(status) => {
      if matches!(status, DbInitStatus::Migrated) {
        return Ok((DbInitStatus::Migrated, Some("version_upgrade".to_string())));
      }
      Ok((status, None))
    }
    Err(SchemaError::SchemaMismatch) | Err(SchemaError::MigrationFailed) => {
      recreate_db(path)?;
      Ok((DbInitStatus::Recreated, Some("schema_mismatch".to_string())))
    }
    Err(SchemaError::VersionTooNew) => Err("Database version is newer than this app".to_string()),
  }
}

fn get_state_path(state: &State<AppState>) -> Result<PathBuf, String> {
  state
    .db_path
    .lock()
    .map_err(|_| "Failed to lock db path".to_string())?
    .clone()
    .ok_or_else(|| "Database not initialized".to_string())
}

#[tauri::command]
fn init_database(path: Option<String>, state: State<AppState>, app: AppHandle) -> Result<String, String> {
  let db_path = resolve_db_path(&app, path)?;
  ensure_db_ready(&db_path)?;
  if let Some(path) = db_path.to_str() {
    let mut config = load_config(&app);
    config.db_path = Some(path.to_string());
    save_config(&app, &config)?;
  }
  *state
    .db_path
    .lock()
    .map_err(|_| "Failed to lock db path".to_string())? = Some(db_path.clone());
  Ok(db_path.to_string_lossy().to_string())
}

#[tauri::command]
fn get_db_path(state: State<AppState>) -> Result<Option<String>, String> {
  let path = get_state_path(&state)?;
  Ok(Some(path.to_string_lossy().to_string()))
}

#[tauri::command]
fn set_db_path(path: String, state: State<AppState>, app: AppHandle) -> Result<DbInitResult, String> {
  let db_path = resolve_db_path(&app, Some(path))?;
  let (status, reason) = ensure_db_ready(&db_path)?;
  let mut config = load_config(&app);
  config.db_path = Some(db_path.to_string_lossy().to_string());
  save_config(&app, &config)?;
  *state
    .db_path
    .lock()
    .map_err(|_| "Failed to lock db path".to_string())? = Some(db_path.clone());
  Ok(DbInitResult {
    path: db_path.to_string_lossy().to_string(),
    status: status.as_str().to_string(),
    reason,
  })
}

#[tauri::command]
fn get_setting(key: String, state: State<AppState>) -> Result<Option<String>, String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  let mut stmt = conn
    .prepare("SELECT value FROM settings WHERE key = ?1")
    .map_err(|e| e.to_string())?;
  let mut rows = stmt.query(params![key]).map_err(|e| e.to_string())?;
  if let Some(row) = rows.next().map_err(|e| e.to_string())? {
    let value: String = row.get(0).map_err(|e| e.to_string())?;
    return Ok(Some(value));
  }
  Ok(None)
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> Result<Vec<(String, String)>, String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  let mut stmt = conn
    .prepare("SELECT key, value FROM settings")
    .map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
    .map_err(|e| e.to_string())?;
  let mut result = Vec::new();
  for row in rows {
    result.push(row.map_err(|e| e.to_string())?);
  }
  Ok(result)
}

#[tauri::command]
fn set_setting(key: String, value: Option<String>, state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  if let Some(value) = value {
    conn
      .execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
      )
      .map_err(|e| e.to_string())?;
  } else {
    conn
      .execute("DELETE FROM settings WHERE key = ?1", params![key])
      .map_err(|e| e.to_string())?;
  }
  Ok(())
}

#[tauri::command]
fn get_vocabulary(state: State<AppState>) -> Result<Vec<WordDetail>, String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  let mut stmt = conn
    .prepare(
      "SELECT word, phonetic, definition, example, translation, part_of_speech, tense, grammatical_number, lemma, morphology, complexity, proficiency, tags, saved_at
       FROM vocabulary
       ORDER BY saved_at DESC",
    )
    .map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map([], |row| {
      let tags_json: String = row.get(12)?;
      let tags = serde_json::from_str::<Vec<String>>(&tags_json).unwrap_or_default();
      Ok(WordDetail {
        word: row.get(0)?,
        phonetic: row.get(1)?,
        definition: row.get(2)?,
        example: row.get(3)?,
        translation: row.get(4)?,
        part_of_speech: row.get(5)?,
        tense: row.get(6)?,
        grammatical_number: row.get(7)?,
        lemma: row.get(8)?,
        morphology: row.get(9)?,
        complexity: row.get(10)?,
        proficiency: row.get(11)?,
        tags,
        saved_at: row.get(13)?,
      })
    })
    .map_err(|e| e.to_string())?;
  let mut result = Vec::new();
  for row in rows {
    result.push(row.map_err(|e| e.to_string())?);
  }
  Ok(result)
}

#[tauri::command]
fn set_vocabulary(words: Vec<WordDetail>, state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let mut conn = open_connection(&path)?;
  let tx = conn.transaction().map_err(|e| e.to_string())?;
  tx.execute("DELETE FROM vocabulary", [])
    .map_err(|e| e.to_string())?;
  {
    let mut stmt = tx
      .prepare(
        "INSERT INTO vocabulary (word, phonetic, definition, example, translation, part_of_speech, tense, grammatical_number, lemma, morphology, complexity, proficiency, tags, saved_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
      )
      .map_err(|e| e.to_string())?;
    for word in words {
      let tags = serde_json::to_string(&word.tags).unwrap_or_else(|_| "[]".to_string());
      stmt
        .execute(params![
          word.word,
          word.phonetic,
          word.definition,
          word.example,
          word.translation,
          word.part_of_speech,
          word.tense,
          word.grammatical_number,
          word.lemma,
          word.morphology,
          word.complexity,
          word.proficiency,
          tags,
          word.saved_at
        ])
        .map_err(|e| e.to_string())?;
    }
  }
  tx.commit().map_err(|e| e.to_string())?;
  Ok(())
}

#[tauri::command]
fn get_glossary_terms(state: State<AppState>) -> Result<Vec<GlossaryTerm>, String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  let mut stmt = conn
    .prepare("SELECT zh, en FROM glossary_terms ORDER BY created_at ASC, zh ASC, en ASC")
    .map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map([], |row| {
      Ok(GlossaryTerm {
        zh: row.get(0)?,
        en: row.get(1)?,
      })
    })
    .map_err(|e| e.to_string())?;
  let mut result = Vec::new();
  for row in rows {
    result.push(row.map_err(|e| e.to_string())?);
  }
  Ok(result)
}

#[tauri::command]
fn set_glossary_terms(terms: Vec<GlossaryTerm>, state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let mut conn = open_connection(&path)?;
  let tx = conn.transaction().map_err(|e| e.to_string())?;
  tx.execute("DELETE FROM glossary_terms", [])
    .map_err(|e| e.to_string())?;
  {
    let mut stmt = tx
      .prepare(
        "INSERT OR IGNORE INTO glossary_terms (zh, en, created_at)
         VALUES (?1, ?2, strftime('%s','now') * 1000)",
      )
      .map_err(|e| e.to_string())?;
    for term in terms {
      stmt
        .execute(params![term.zh, term.en])
        .map_err(|e| e.to_string())?;
    }
  }
  tx.commit().map_err(|e| e.to_string())?;
  Ok(())
}

#[tauri::command]
fn clear_glossary_terms(state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  conn.execute("DELETE FROM glossary_terms", [])
    .map_err(|e| e.to_string())?;
  Ok(())
}

#[tauri::command]
fn clear_all(state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  conn.execute_batch("DELETE FROM settings; DELETE FROM vocabulary; DELETE FROM glossary_terms;")
    .map_err(|e| e.to_string())?;
  Ok(())
}

fn main() {
  tauri::Builder::default()
    .manage(AppState::default())
    .setup(|app| {
      let state = app.state::<AppState>();
      let db_path = resolve_db_path(&app.handle(), None)?;
      ensure_db_ready(&db_path)?;
      *state
        .db_path
        .lock()
        .map_err(|_| "Failed to lock db path".to_string())? = Some(db_path);
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      init_database,
      get_db_path,
      set_db_path,
      get_setting,
      get_settings,
      set_setting,
      get_vocabulary,
      set_vocabulary,
      get_glossary_terms,
      set_glossary_terms,
      clear_glossary_terms,
      clear_all
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
