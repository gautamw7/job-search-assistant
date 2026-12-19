use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::Duration;
use tauri::Manager;

/// Everything the backend process needs, decided once per launch.
pub struct BackendEnv {
    pub port: u16,
    pub token: String,
    pub data_dir: PathBuf,
    pub log_dir: PathBuf,
}

/// Ask the OS for a free localhost port so a busy 8000 can never make us talk
/// to some other program.
pub fn pick_free_port() -> u16 {
    TcpListener::bind("127.0.0.1:0")
        .and_then(|l| l.local_addr())
        .map(|a| a.port())
        .unwrap_or(8000)
}

/// Per-launch secret the frontend must send as `X-API-Token`. `RandomState` is
/// seeded from OS entropy, so this is unguessable by web pages.
pub fn generate_token() -> String {
    (0..4)
        .map(|_| format!("{:016x}", RandomState::new().build_hasher().finish()))
        .collect()
}

/// Python inside a uv venv: `Scripts\python.exe` on Windows, `bin/python` elsewhere.
fn venv_python_rel(windows: bool) -> &'static str {
    if windows {
        ".venv/Scripts/python.exe"
    } else {
        ".venv/bin/python"
    }
}

pub fn resolve_python(manifest_dir: &Path) -> PathBuf {
    // 1) project-local venv at repo root (uv default)
    let local_root = manifest_dir
        .join("..")
        .join(venv_python_rel(cfg!(windows)));
    if local_root.exists() {
        return local_root;
    }
    // 2) python3 / python on PATH
    for cand in ["python3", "python"] {
        if Command::new(cand)
            .arg("--version")
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
        {
            return PathBuf::from(cand);
        }
    }
    PathBuf::from("python3")
}

/// Base name of the program inside the one-folder sidecar build.
const SIDECAR_BASE: &str = "job-search-api";

/// Program file name for a platform: base name plus its executable suffix
/// (`.exe` on Windows, empty elsewhere). The suffix is passed in so tests can
/// check the Windows names on any OS.
fn exe_name(base: &str, suffix: &str) -> String {
    format!("{base}{suffix}")
}

/// Where the sidecar program may be, in order of preference.
/// Release: the folder bundled as a resource (tauri.conf.json `bundle.resources`).
/// Dev: the folder written by `make build-sidecar`.
pub fn sidecar_candidates(resource_dir: Option<&Path>, project_root: &Path) -> Vec<PathBuf> {
    sidecar_candidates_for(std::env::consts::EXE_SUFFIX, resource_dir, project_root)
}

fn sidecar_candidates_for(
    suffix: &str,
    resource_dir: Option<&Path>,
    project_root: &Path,
) -> Vec<PathBuf> {
    let exe = exe_name(SIDECAR_BASE, suffix);
    let mut candidates = Vec::new();
    if let Some(res) = resource_dir {
        candidates.push(res.join(SIDECAR_BASE).join(&exe));
    }
    candidates.push(project_root.join("binaries").join(SIDECAR_BASE).join(&exe));
    candidates
}

/// File names Tectonic may have next to the executable. Tauri's externalBin
/// strips the target triple when bundling, so the plain name comes first; the
/// triple name is the dev layout (`make fetch-tectonic`).
fn tectonic_names(suffix: &str, triple: &str) -> Vec<String> {
    vec![
        exe_name("tectonic", suffix),
        exe_name(&format!("tectonic-{triple}"), suffix),
    ]
}

pub fn resolve_sidecar_binary(app: &tauri::AppHandle, project_root: &Path) -> Option<PathBuf> {
    let resource_dir = app.path().resource_dir().ok();
    sidecar_candidates(resource_dir.as_deref(), project_root)
        .into_iter()
        .find(|c| c.is_file())
}

#[cfg(test)]
mod sidecar_tests {
    use super::*;

    #[test]
    fn release_looks_in_the_bundled_folder_first() {
        let got = sidecar_candidates(Some(Path::new("/app/res")), Path::new("/repo"));
        assert_eq!(got[0], Path::new("/app/res/job-search-api/job-search-api"));
    }

    #[test]
    fn windows_sidecar_names_end_in_exe() {
        let got = sidecar_candidates_for(".exe", Some(Path::new("/res")), Path::new("/repo"));
        assert!(got.iter().all(|p| p.file_name().unwrap() == "job-search-api.exe"));
    }

    #[test]
    fn tectonic_names_follow_the_suffix_and_triple() {
        assert_eq!(tectonic_names("", "a-b-c"), vec!["tectonic", "tectonic-a-b-c"]);
        assert_eq!(
            tectonic_names(".exe", "a-b-c"),
            vec!["tectonic.exe", "tectonic-a-b-c.exe"]
        );
    }

    #[test]
    fn tectonic_names_use_the_build_triple_not_a_literal() {
        let names = tectonic_names(std::env::consts::EXE_SUFFIX, env!("TARGET_TRIPLE"));
        assert!(names[1].contains(env!("TARGET_TRIPLE")));
    }

    #[test]
    fn venv_python_path_per_platform() {
        assert_eq!(venv_python_rel(true), ".venv/Scripts/python.exe");
        assert_eq!(venv_python_rel(false), ".venv/bin/python");
    }

    #[test]
    fn dev_uses_the_folder_from_make_build_sidecar() {
        let got = sidecar_candidates(None, Path::new("/repo"));
        assert_eq!(got, vec![Path::new("/repo/binaries/job-search-api/job-search-api").to_path_buf()]);
    }

    #[test]
    fn never_picks_the_old_single_file_name() {
        let got = sidecar_candidates(Some(Path::new("/res")), Path::new("/repo"));
        assert!(got.iter().all(|p| !p.to_string_lossy().contains(env!("TARGET_TRIPLE"))));
    }
}

/// Bundled Tectonic (externalBin, placed next to the executable) for PDF resumes.
fn bundled_tectonic() -> Option<PathBuf> {
    let exe_dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
    tectonic_names(std::env::consts::EXE_SUFFIX, env!("TARGET_TRIPLE"))
        .iter()
        .map(|n| exe_dir.join(n))
        .find(|p| p.is_file())
}

fn apply_env(cmd: &mut Command, env: &BackendEnv, cwd: &Path, out: Stdio, err: Stdio) {
    if let Some(tectonic) = bundled_tectonic() {
        cmd.env("JOB_SEARCH_TECTONIC", tectonic);
    }
    cmd.current_dir(cwd)
        .env("JOB_SEARCH_DATA_DIR", &env.data_dir)
        .env("JOB_SEARCH_LOG_DIR", &env.log_dir)
        .env("JOB_SEARCH_API_TOKEN", &env.token)
        // The backend exits on its own if this process disappears.
        .env("JOB_SEARCH_PARENT_PID", std::process::id().to_string())
        .stdout(out)
        .stderr(err);
}

pub fn spawn_sidecar(
    bin: &Path,
    cwd: &Path,
    env: &BackendEnv,
    stdout: Stdio,
    stderr: Stdio,
) -> std::io::Result<Child> {
    let mut cmd = Command::new(bin);
    cmd.args(["--host", "127.0.0.1", "--port", &env.port.to_string()]);
    apply_env(&mut cmd, env, cwd, stdout, stderr);
    cmd.spawn()
}

pub fn spawn_python(
    python_path: &Path,
    cwd: &Path,
    env: &BackendEnv,
    stdout: Stdio,
    stderr: Stdio,
) -> std::io::Result<Child> {
    let mut cmd = Command::new(python_path);
    cmd.args([
        "-m",
        "uvicorn",
        "app.app:app",
        "--host",
        "127.0.0.1",
        "--port",
        &env.port.to_string(),
    ]);
    apply_env(&mut cmd, env, cwd, stdout, stderr);
    cmd.spawn()
}

/// Stop the backend politely (SIGTERM lets uvicorn flush), then force it.
pub fn terminate(mut child: Child) {
    #[cfg(unix)]
    {
        let _ = Command::new("kill")
            .args(["-TERM", &child.id().to_string()])
            .status();
        for _ in 0..15 {
            if matches!(child.try_wait(), Ok(Some(_))) {
                return;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
    }
    let _ = child.kill();
    let _ = child.wait();
}
