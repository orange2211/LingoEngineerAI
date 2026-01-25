use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
struct AppState {
  db_path: Mutex<Option<PathBuf>>,
}

#[derive(Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
  db_path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct WordDetail {
  word: String,
  phonetic: String,
  definition: String,
  example: String,
  translation: String,
  saved_at: Option<i64>,
  complexity: i64,
  proficiency: i64,
  tags: Vec<String>,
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
    return Ok(PathBuf::from(path));
  }
  let config = load_config(app);
  if let Some(path) = config.db_path {
    return Ok(PathBuf::from(path));
  }
  let base = tauri::api::path::app_data_dir(&app.config())
    .ok_or_else(|| "Failed to resolve app data directory".to_string())?;
  Ok(base.join("lingoengineer.sqlite"))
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

fn init_schema(conn: &Connection) -> Result<(), String> {
  conn.execute_batch(
    "CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vocabulary (
      word TEXT PRIMARY KEY,
      phonetic TEXT,
      definition TEXT,
      example TEXT,
      translation TEXT,
      complexity INTEGER NOT NULL,
      proficiency INTEGER NOT NULL,
      tags TEXT NOT NULL,
      saved_at INTEGER
    );",
  )
  .map_err(|e| e.to_string())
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

fn ensure_schema(conn: &Connection) -> Result<(), String> {
  let settings_expected = ["key", "value"];
  let vocab_expected = [
    "word",
    "phonetic",
    "definition",
    "example",
    "translation",
    "complexity",
    "proficiency",
    "tags",
    "saved_at",
  ];

  let settings_ok = table_exists(conn, "settings")? && columns_ok(conn, "settings", &settings_expected)?;
  let vocab_ok = table_exists(conn, "vocabulary")? && columns_ok(conn, "vocabulary", &vocab_expected)?;

  if !settings_ok {
    conn
      .execute("DROP TABLE IF EXISTS settings", [])
      .map_err(|e| e.to_string())?;
  }
  if !vocab_ok {
    conn
      .execute("DROP TABLE IF EXISTS vocabulary", [])
      .map_err(|e| e.to_string())?;
  }

  init_schema(conn)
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
  ensure_parent_dir(&db_path)?;
  let conn = open_connection(&db_path)?;
  ensure_schema(&conn)?;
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
fn set_db_path(path: String, state: State<AppState>, app: AppHandle) -> Result<String, String> {
  let db_path = resolve_db_path(&app, Some(path))?;
  ensure_parent_dir(&db_path)?;
  let conn = open_connection(&db_path)?;
  ensure_schema(&conn)?;
  let mut config = load_config(&app);
  config.db_path = Some(db_path.to_string_lossy().to_string());
  save_config(&app, &config)?;
  *state
    .db_path
    .lock()
    .map_err(|_| "Failed to lock db path".to_string())? = Some(db_path.clone());
  Ok(db_path.to_string_lossy().to_string())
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
      "SELECT word, phonetic, definition, example, translation, complexity, proficiency, tags, saved_at
       FROM vocabulary
       ORDER BY saved_at DESC",
    )
    .map_err(|e| e.to_string())?;
  let rows = stmt
    .query_map([], |row| {
      let tags_json: String = row.get(7)?;
      let tags = serde_json::from_str::<Vec<String>>(&tags_json).unwrap_or_default();
      Ok(WordDetail {
        word: row.get(0)?,
        phonetic: row.get(1)?,
        definition: row.get(2)?,
        example: row.get(3)?,
        translation: row.get(4)?,
        complexity: row.get(5)?,
        proficiency: row.get(6)?,
        tags,
        saved_at: row.get(8)?,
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
        "INSERT INTO vocabulary (word, phonetic, definition, example, translation, complexity, proficiency, tags, saved_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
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
fn clear_all(state: State<AppState>) -> Result<(), String> {
  let path = get_state_path(&state)?;
  let conn = open_connection(&path)?;
  conn.execute_batch("DELETE FROM settings; DELETE FROM vocabulary;")
    .map_err(|e| e.to_string())?;
  Ok(())
}

fn main() {
  tauri::Builder::default()
    .manage(AppState::default())
    .setup(|app| {
      let state = app.state::<AppState>();
      let db_path = resolve_db_path(&app.handle(), None)?;
      ensure_parent_dir(&db_path)?;
      let conn = open_connection(&db_path)?;
      ensure_schema(&conn)?;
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
      clear_all
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
