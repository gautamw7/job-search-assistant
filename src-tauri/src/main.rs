#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backend;
mod paths;

use std::fs::OpenOptions;
use std::path::Path;
use std::process::{Child, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::Manager;

struct BackendProcess(Mutex<Option<Child>>);

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct BackendConfig {
    base_url: String,
    token: String,
    log_dir: String,
}

/// The frontend asks for the per-launch port + token instead of hard-coding them.
#[tauri::command]
fn get_backend_config(config: tauri::State<BackendConfig>) -> BackendConfig {
    config.inner().clone()
}

/// Startup timing: when COLD_OPEN_TIMING_FILE is set, append "<label> <epoch_ms>".
/// A no-op otherwise, so normal launches pay nothing.
fn mark(label: &str) {
    if let Ok(path) = std::env::var("COLD_OPEN_TIMING_FILE") {
        let ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(path) {
            use std::io::Write;
            let _ = writeln!(f, "{} {}", label, ms);
        }
    }
}

#[tauri::command]
fn report_mark(label: String) {
    mark(&label);
}

/// Open a fresh append handle for the backend's stdout/stderr capture file.
fn open_out(path: &Path) -> (Stdio, Stdio) {
    match OpenOptions::new().create(true).append(true).open(path) {
        Ok(file) => {
            let out = file.try_clone().map(Stdio::from).unwrap_or_else(|_| Stdio::null());
            (out, Stdio::from(file))
        }
        Err(_) => (Stdio::null(), Stdio::null()),
    }
}

fn main() {
    mark("rust-main");
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(BackendProcess(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![get_backend_config, report_mark])
        .setup(|app| {
            let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
            let project_root = paths::project_root(manifest_dir);

            // Debug: repo_root/data & logs. Release: app_data_dir.
            let data_dir = paths::data_dir(&project_root, app.handle());
            let log_base = paths::log_base(&project_root, app.handle());
            let log_dir = paths::daily_log_dir(&log_base);
            let _ = std::fs::create_dir_all(&log_dir);
            let _ = std::fs::create_dir_all(&data_dir);
            // The backend writes app.log itself; this captures raw stdout/stderr
            // (e.g. a crash before logging starts) separately.
            let capture_path = log_dir.join("sidecar.out.log");

            let env = backend::BackendEnv {
                port: backend::pick_free_port(),
                token: backend::generate_token(),
                data_dir,
                log_dir: log_base,
            };
            app.manage(BackendConfig {
                base_url: format!("http://127.0.0.1:{}", env.port),
                token: env.token.clone(),
                log_dir: env.log_dir.display().to_string(),
            });

            // Show the window first: the backend starts on its own thread, and the
            // frontend waits for /health behind its boot screen.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let state = handle.state::<BackendProcess>();
                    let mut started = false;

                // In dev, run the live Python source (a stale frozen binary would hide your edits).
                // In release, prefer the bundled sidecar; fall back to Python if it is missing or dies.
                let prefer_python = cfg!(debug_assertions) && manifest_dir.join("../.venv/bin/python").exists();
                let sidecar = if prefer_python {
                    None
                } else {
                    backend::resolve_sidecar_binary(&handle, &project_root)
                };
                if let Some(bin) = sidecar {
                    let (out, err) = open_out(&capture_path);
                    match backend::spawn_sidecar(&bin, &project_root, &env, out, err) {
                        Ok(mut child) => {
                            std::thread::sleep(Duration::from_millis(800));
                            match child.try_wait() {
                                Ok(Some(status)) => eprintln!(
                                    "⚠️ Sidecar {:?} exited early ({}) — falling back to Python",
                                    bin, status
                                ),
                                _ => {
                                    *state.0.lock().unwrap() = Some(child);
                                    println!("🚀 Sidecar spawned: {:?} on port {}", bin, env.port);
                                    started = true;
                                }
                            }
                        }
                        Err(e) => eprintln!(
                            "⚠️ Failed to spawn sidecar {:?}: {} — falling back to Python",
                            bin, e
                        ),
                    }
                }

                if !started {
                    let python = backend::resolve_python(manifest_dir);
                    let (out, err) = open_out(&capture_path);
                    match backend::spawn_python(&python, &project_root, &env, out, err) {
                        Ok(child) => {
                            *state.0.lock().unwrap() = Some(child);
                            println!("🚀 FastAPI spawned via {:?} on port {}", python, env.port);
                        }
                        Err(e) => eprintln!(
                            "⚠️ Failed to spawn FastAPI via {:?} (cwd={:?}): {}. Install the uv venv or add python to PATH.",
                            python, project_root, e
                        ),
                    }
                }
            });
            mark("setup-done");
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // Exit fires however the app ends (window close, quit, Ctrl+C),
            // unlike a single window's Destroyed event.
            if let tauri::RunEvent::Exit = event {
                let state = app.state::<BackendProcess>();
                let child = state.0.lock().unwrap().take();
                if let Some(child) = child {
                    backend::terminate(child);
                    println!("🛑 Backend terminated.");
                }
            }
        });
}
