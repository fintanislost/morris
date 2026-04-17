//! Morris Tauri entry point.
//!
//! In dev builds (`pnpm tauri:dev`) the window loads `devUrl` (the Next.js
//! dev server started by `beforeDevCommand`) — no sidecar is spawned.
//!
//! In release builds the window stays hidden until the Node.js sidecar is
//! ready; then Rust navigates the webview to `http://127.0.0.1:<port>` and
//! shows the window. Avoiding a visible loading step means we don't need
//! frontendDist to resolve at runtime (it previously rendered as a white
//! screen because Tauri's initial webview URL never found an embedded
//! index.html in the bundle).

use std::sync::Mutex;

use tauri::Manager;

#[cfg(not(debug_assertions))]
use std::io::{Read, Write};
#[cfg(not(debug_assertions))]
use std::net::{SocketAddr, TcpListener, TcpStream};
#[cfg(not(debug_assertions))]
use std::path::{Path, PathBuf};
#[cfg(not(debug_assertions))]
use std::process::{Command, Stdio};
#[cfg(not(debug_assertions))]
use std::time::{Duration, Instant};

#[cfg(not(debug_assertions))]
use tauri::AppHandle;
#[cfg(not(debug_assertions))]
use tauri_plugin_shell::ShellExt;

#[cfg(not(debug_assertions))]
const SIDECAR_NAME: &str = "node";

/// A running sidecar child process — either a plain OS process (dev escape
/// hatch via `MORRIS_NODE_BIN`) or a Tauri-shell-managed bundled binary.
#[cfg(not(debug_assertions))]
enum SidecarChild {
    Process(std::process::Child),
    TauriShell(tauri_plugin_shell::process::CommandChild),
}

#[cfg(not(debug_assertions))]
impl SidecarChild {
    fn kill(self) {
        match self {
            Self::Process(mut c) => {
                let _ = c.kill();
                let _ = c.wait();
            }
            Self::TauriShell(c) => {
                let _ = c.kill();
            }
        }
    }
}

/// Keeps the spawned sidecar child alive for the app's lifetime and kills it
/// when Tauri drops managed state on shutdown.
struct SidecarGuard {
    #[cfg(not(debug_assertions))]
    child: Mutex<Option<SidecarChild>>,
    #[cfg(debug_assertions)]
    _placeholder: Mutex<()>,
}

impl Drop for SidecarGuard {
    fn drop(&mut self) {
        #[cfg(not(debug_assertions))]
        {
            if let Ok(mut guard) = self.child.lock() {
                if let Some(child) = guard.take() {
                    child.kill();
                }
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // On recent Linux distros WebKitGTK's DMA-BUF renderer fails on some
    // Wayland + GPU-driver combinations ("Failed to create GBM buffer of
    // size …"), leaving the webview stuck on a blank frame. Disabling it
    // forces WebKit back to its fallback renderer, which is slower per frame
    // but actually paints. Users can re-enable explicitly if they prefer.
    // https://github.com/tauri-apps/tauri/issues/9304
    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        // SAFETY: set_var is called before any thread could observe the
        // environment — Tauri's webview hasn't started yet.
        unsafe { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1") };
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            #[cfg(not(debug_assertions))]
            {
                // Hide the window until the sidecar is reachable. This avoids
                // showing the user a blank webview while Next.js boots.
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
                start_sidecar(app.handle().clone())?;
            }

            #[cfg(debug_assertions)]
            {
                // Dev: Tauri loads devUrl directly. Install a no-op guard so
                // `manage` has a consistent type across build configurations.
                app.manage(SidecarGuard {
                    _placeholder: Mutex::new(()),
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(not(debug_assertions))]
fn start_sidecar(app: AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let app_data_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&app_data_dir)?;
    let uploads_dir = app_data_dir.join("uploads");
    std::fs::create_dir_all(&uploads_dir)?;
    let db_path = app_data_dir.join("morris.db");

    let resource_dir = app.path().resource_dir()?;
    let server_js: PathBuf = resource_dir.join("bundled-server").join("server.js");
    if !server_js.exists() {
        return Err(format!(
            "bundled server missing at {}",
            server_js.display()
        )
        .into());
    }

    let listener = TcpListener::bind("127.0.0.1:0")?;
    let port = listener.local_addr()?.port();
    drop(listener);

    // Spawn — either the dev/troubleshooting override path or the
    // Tauri-bundled sidecar (default).
    let child = if let Some(override_bin) = locate_node_override() {
        spawn_via_process_command(&override_bin, &server_js, &db_path, &uploads_dir, port)?
    } else {
        spawn_via_tauri_shell(&app, &server_js, &db_path, &uploads_dir, port)?
    };

    app.manage(SidecarGuard {
        child: Mutex::new(Some(child)),
    });

    let handle = app.clone();
    std::thread::spawn(move || {
        if wait_for_server(port, Duration::from_secs(30)).is_err() {
            eprintln!("[morris] sidecar never reached /api/health — exiting");
            handle.exit(1);
            return;
        }
        let Some(window) = handle.get_webview_window("main") else {
            eprintln!("[morris] main window missing after sidecar ready");
            return;
        };
        let url = format!("http://127.0.0.1:{}/", port);
        match url.parse() {
            Ok(parsed) => {
                if let Err(e) = window.navigate(parsed) {
                    eprintln!("[morris] window.navigate({}) failed: {}", url, e);
                }
            }
            Err(e) => eprintln!("[morris] url parse failed for {}: {}", url, e),
        }
        // Give the webview a moment to render the new URL before showing the
        // window, so the user doesn't briefly see a blank frame.
        std::thread::sleep(Duration::from_millis(500));
        if let Err(e) = window.show() {
            eprintln!("[morris] window.show() failed: {}", e);
        }
        if let Err(e) = window.set_focus() {
            eprintln!("[morris] window.set_focus() failed: {}", e);
        }
        eprintln!("[morris] webview navigated to {}", url);
    });

    Ok(())
}

/// Dev/troubleshooting escape hatch: if `MORRIS_NODE_BIN` is set AND points
/// at an existing file, return it. Otherwise return `None` so the caller
/// falls back to the bundled Tauri sidecar.
#[cfg(not(debug_assertions))]
fn locate_node_override() -> Option<PathBuf> {
    std::env::var("MORRIS_NODE_BIN").ok().and_then(|p| {
        let path = PathBuf::from(p);
        if path.exists() {
            Some(path)
        } else {
            None
        }
    })
}

#[cfg(not(debug_assertions))]
fn spawn_via_process_command(
    bin: &Path,
    server_js: &Path,
    db_path: &Path,
    uploads_dir: &Path,
    port: u16,
) -> Result<SidecarChild, Box<dyn std::error::Error>> {
    let child = Command::new(bin)
        .arg(server_js)
        .env("DATABASE_URL", db_path)
        .env("UPLOADS_DIR", uploads_dir)
        .env("MORRIS_AUTO_SEED", "1")
        .env("PORT", port.to_string())
        .env("HOSTNAME", "127.0.0.1")
        .stdout(Stdio::inherit())
        .stderr(Stdio::inherit())
        .spawn()?;
    eprintln!(
        "[morris] sidecar spawned via MORRIS_NODE_BIN={}",
        bin.display()
    );
    Ok(SidecarChild::Process(child))
}

#[cfg(not(debug_assertions))]
fn spawn_via_tauri_shell(
    app: &AppHandle,
    server_js: &Path,
    db_path: &Path,
    uploads_dir: &Path,
    port: u16,
) -> Result<SidecarChild, Box<dyn std::error::Error>> {
    let cmd = app
        .shell()
        .sidecar(SIDECAR_NAME)
        .map_err(|e| format!("sidecar resolution failed: {}", e))?
        .arg(server_js.display().to_string())
        .env("DATABASE_URL", db_path.display().to_string())
        .env("UPLOADS_DIR", uploads_dir.display().to_string())
        .env("MORRIS_AUTO_SEED", "1")
        .env("PORT", port.to_string())
        .env("HOSTNAME", "127.0.0.1");
    let (mut rx, child) = cmd
        .spawn()
        .map_err(|e| format!("sidecar spawn failed: {}", e))?;

    // Drain the receiver so the sidecar's stdout/stderr pipe never fills.
    // Without this drain, Node blocks on write once the buffer is full and the
    // sidecar stalls. See tauri-apps/plugins-workspace#2152.
    std::thread::spawn(move || {
        use tauri_plugin_shell::process::CommandEvent;
        while let Some(event) = rx.blocking_recv() {
            match event {
                CommandEvent::Stderr(bytes) => {
                    eprintln!("[morris:node] {}", String::from_utf8_lossy(&bytes).trim_end());
                }
                CommandEvent::Error(err) => {
                    eprintln!("[morris:node] error: {}", err);
                }
                CommandEvent::Terminated(payload) => {
                    eprintln!("[morris:node] process exited: {:?}", payload);
                }
                _ => {}
            }
        }
    });

    eprintln!("[morris] sidecar spawned via tauri-plugin-shell (bundled Node)");
    Ok(SidecarChild::TauriShell(child))
}

#[cfg(not(debug_assertions))]
fn wait_for_server(port: u16, timeout: Duration) -> Result<(), String> {
    let addr: SocketAddr = format!("127.0.0.1:{}", port)
        .parse()
        .map_err(|e: std::net::AddrParseError| e.to_string())?;
    let start = Instant::now();
    while start.elapsed() < timeout {
        if let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(500)) {
            stream
                .set_read_timeout(Some(Duration::from_secs(2)))
                .ok();
            stream
                .set_write_timeout(Some(Duration::from_secs(2)))
                .ok();
            let req = b"GET /api/health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n";
            if stream.write_all(req).is_ok() {
                let mut buf = [0u8; 64];
                if let Ok(n) = stream.read(&mut buf) {
                    // Response starts with "HTTP/1.1 200 OK"; bytes 9..12 are the status code
                    if n >= 12 && &buf[9..12] == b"200" {
                        return Ok(());
                    }
                }
            }
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    Err("timeout".into())
}
