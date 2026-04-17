//! Morris Tauri entry point.
//!
//! In dev builds (`pnpm tauri:dev`) the window loads `devUrl` (the Next.js
//! dev server started by `beforeDevCommand`) — no sidecar is spawned.
//!
//! In release builds the app launches a Node.js sidecar running the bundled
//! `.next/standalone/server.js`, waits for `/api/health` to respond, then
//! navigates the webview from the loading screen to `http://127.0.0.1:<port>`.

use std::sync::Mutex;

use tauri::Manager;

#[cfg(not(debug_assertions))]
use std::io::{Read, Write};
#[cfg(not(debug_assertions))]
use std::net::{SocketAddr, TcpListener, TcpStream};
#[cfg(not(debug_assertions))]
use std::path::PathBuf;
#[cfg(not(debug_assertions))]
use std::process::{Child, Command, Stdio};
#[cfg(not(debug_assertions))]
use std::time::{Duration, Instant};

#[cfg(not(debug_assertions))]
use tauri::AppHandle;

/// Keeps the spawned sidecar child alive for the app's lifetime and kills it
/// when Tauri drops managed state on shutdown.
struct SidecarGuard {
    #[cfg(not(debug_assertions))]
    child: Mutex<Option<Child>>,
    #[cfg(debug_assertions)]
    _placeholder: Mutex<()>,
}

impl Drop for SidecarGuard {
    fn drop(&mut self) {
        #[cfg(not(debug_assertions))]
        {
            if let Ok(mut guard) = self.child.lock() {
                if let Some(mut child) = guard.take() {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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

    let node_bin = locate_node()?;

    let child = Command::new(node_bin)
        .arg(&server_js)
        .env("DATABASE_URL", &db_path)
        .env("UPLOADS_DIR", &uploads_dir)
        .env("MORRIS_AUTO_SEED", "1")
        .env("PORT", port.to_string())
        .env("HOSTNAME", "127.0.0.1")
        .stdout(Stdio::inherit())
        .stderr(Stdio::inherit())
        .spawn()?;

    app.manage(SidecarGuard {
        child: Mutex::new(Some(child)),
    });

    let handle = app.clone();
    std::thread::spawn(move || {
        if wait_for_server(port, Duration::from_secs(30)).is_ok() {
            if let Some(window) = handle.get_webview_window("main") {
                let url = format!("http://127.0.0.1:{}/", port);
                if let Ok(parsed) = url.parse() {
                    let _ = window.navigate(parsed);
                }
            }
        } else {
            eprintln!("[morris] sidecar never reached /api/health — exiting");
            handle.exit(1);
        }
    });

    Ok(())
}

/// Resolve the `node` executable. Prefers `$MORRIS_NODE_BIN`; otherwise
/// falls back to `node` on `PATH`. A future iteration can ship Node itself
/// as an external Tauri binary; for now the host provides one.
#[cfg(not(debug_assertions))]
fn locate_node() -> Result<PathBuf, Box<dyn std::error::Error>> {
    if let Ok(override_path) = std::env::var("MORRIS_NODE_BIN") {
        let p = PathBuf::from(override_path);
        if p.exists() {
            return Ok(p);
        }
    }
    Ok(PathBuf::from("node"))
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
