use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::State;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

struct EngineProcess {
    child: CommandChild,
    rx: tauri::async_runtime::Receiver<CommandEvent>,
    stdout_lines: VecDeque<String>,
    stdout_buffer: String,
}

struct EngineState(Arc<Mutex<Option<EngineProcess>>>);

#[derive(Serialize, Deserialize)]
struct IpcRequest {
    jsonrpc: String,
    id: u64,
    method: String,
    params: Value,
}

#[derive(Serialize, Deserialize)]
struct IpcResponse {
    result: Option<Value>,
    error: Option<IpcError>,
}

#[derive(Serialize, Deserialize)]
struct IpcError {
    code: Value,
    message: String,
    data: Option<Value>,
}

fn owner_error(kind: &str, message: impl Into<String>, recovery: impl Into<String>) -> String {
    serde_json::json!({
        "kind": kind,
        "message": message.into(),
        "recovery": recovery.into(),
    })
    .to_string()
}

fn collect_stdout_lines(buffer: &mut String, chunk: &[u8], out: &mut VecDeque<String>) {
    let text = String::from_utf8_lossy(chunk);
    buffer.push_str(&text);

    while let Some(newline_idx) = buffer.find('\n') {
        let mut line = buffer.drain(..=newline_idx).collect::<String>();
        while line.ends_with('\n') || line.ends_with('\r') {
            line.pop();
        }
        if !line.trim().is_empty() {
            out.push_back(line);
        }
    }
}

fn spawn_engine(app: &tauri::AppHandle) -> Result<EngineProcess, String> {
    let sidecar = app
        .shell()
        .sidecar("ohmyproduct-engine")
        .map_err(|e| owner_error(
            "sidecar_missing",
            format!("Engine sidecar is not configured or was not found: {e}"),
            "The local AI runtime is missing. Reinstall or rebuild the desktop app, then try again.",
        ))?;
    let (rx, child) = sidecar.spawn().map_err(|e| {
        owner_error(
            "python_missing",
            format!("Could not start the local engine sidecar: {e}"),
            "The local AI runtime could not start. Open Settings → Advanced check for the exact requirement.",
        )
    })?;
    Ok(EngineProcess {
        child,
        rx,
        stdout_lines: VecDeque::new(),
        stdout_buffer: String::new(),
    })
}

#[tauri::command]
async fn ipc_call(
    method: String,
    params: Option<Value>,
    state: State<'_, EngineState>,
    app: tauri::AppHandle,
) -> Result<Value, String> {
    let engine = state.0.clone();
    tauri::async_runtime::spawn_blocking(move || ipc_call_sync(method, params, engine, app))
        .await
        .map_err(|e| {
            owner_error(
                "engine_recovering",
                format!("The local AI request worker stopped unexpectedly: {e}"),
                "Try again. The app will start a fresh local AI process automatically.",
            )
        })?
}

fn request_timeout(method: &str) -> Duration {
    match method {
        "engine.ping" => Duration::from_secs(10),
        "engine.doctor" => Duration::from_secs(30),
        "project.autoinit" => Duration::from_secs(180),
        "loop.run" | "verify.run" => Duration::from_secs(300),
        _ => Duration::from_secs(45),
    }
}

fn ipc_call_sync(
    method: String,
    params: Option<Value>,
    engine: Arc<Mutex<Option<EngineProcess>>>,
    app: tauri::AppHandle,
) -> Result<Value, String> {
    let timeout = request_timeout(&method);
    let deadline = Instant::now() + timeout;
    let mut guard = match engine.lock() {
        Ok(guard) => guard,
        Err(poisoned) => {
            // A previous request panicked while holding the engine process state.
            // Recover the lock instead of leaking a Rust "poisoned lock" error to
            // the UI. The safest recovery is to drop the possibly inconsistent
            // sidecar handle and let the normal startup path spawn a fresh engine.
            let mut guard = poisoned.into_inner();
            let _ = guard.take();
            guard
        }
    };

    let mut process = match guard.take() {
        Some(process) => process,
        None => spawn_engine(&app)?,
    };

    let req = serde_json::to_string(&IpcRequest {
        jsonrpc: "2.0".to_string(),
        id: 1,
        method,
        params: params.unwrap_or(Value::Null),
    })
    .map_err(|e| e.to_string())?
        + "\n";

    if process.child.write(req.as_bytes()).is_err() {
        let _ = process.child.kill();
        return Err(owner_error(
            "sidecar_crash",
            "The local AI runtime stopped accepting requests.",
            "Try again. The app will start a fresh local AI runtime on the next request.",
        ));
    }

    loop {
        if let Some(line) = process.stdout_lines.pop_front() {
            let response: IpcResponse = match serde_json::from_str(&line) {
                Ok(response) => response,
                Err(e) => {
                    let _ = process.child.kill();
                    return Err(owner_error(
                        "engine_invalid_response",
                        format!("Local AI returned an unreadable response: {e}"),
                        "Try again. If it repeats, open Settings → Advanced check.",
                    ));
                }
            };
            if let Some(error) = response.error {
                let recovery = error
                    .data
                    .as_ref()
                    .and_then(|data| data.get("recovery"))
                    .and_then(Value::as_str)
                    .unwrap_or("Fix the reported engine issue, then retry the action.");
                let err = owner_error("engine_error", error.message, recovery);
                *guard = Some(process);
                return Err(err);
            }
            let result = response.result.unwrap_or_else(|| serde_json::json!({
                "ok": false,
                "message": "Engine returned an empty result.",
                "recovery": "Retry the action; if this repeats, report the method name and engine logs."
            }));
            *guard = Some(process);
            return Ok(result);
        }

        if Instant::now() >= deadline {
            let _ = process.child.kill();
            return Err(owner_error(
                "sidecar_timeout",
                format!("Local AI did not answer within {} seconds.", timeout.as_secs()),
                "Try again. The app will replace the stuck local AI process automatically.",
            ));
        }

        let event = match process.rx.try_recv() {
            Ok(event) => event,
            Err(error) => {
                if format!("{error:?}") == "Disconnected" {
                    return Err(owner_error(
                        "sidecar_crash",
                        "The local AI runtime closed unexpectedly.",
                        "Try again. The app will start a fresh local AI runtime on the next request.",
                    ));
                }
                thread::sleep(Duration::from_millis(20));
                continue;
            }
        };

        match event {
            CommandEvent::Stdout(bytes) => {
                collect_stdout_lines(&mut process.stdout_buffer, &bytes, &mut process.stdout_lines);
            }
            CommandEvent::Stderr(bytes) => {
                let text = String::from_utf8_lossy(&bytes);
                let trimmed = text.trim();
                if !trimmed.is_empty() {
                    eprintln!("ohmyproduct-engine stderr: {trimmed}");
                }
            }
            CommandEvent::Error(error) => {
                let _ = process.child.kill();
                return Err(owner_error(
                    "sidecar_crash",
                    format!("Local AI runtime reported a process error: {error}"),
                    "Try again. The app will start a fresh local AI runtime on the next request.",
                ));
            }
            CommandEvent::Terminated(payload) => {
                return Err(owner_error(
                    "sidecar_crash",
                    format!("Local AI runtime exited with code {:?}.", payload.code),
                    "Try again. The app will start a fresh local AI runtime on the next request.",
                ));
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{collect_stdout_lines, owner_error, request_timeout};
    use std::collections::VecDeque;

    #[test]
    fn stdout_line_collector_handles_partial_crlf_and_empty_lines() {
        let mut buffer = String::new();
        let mut lines = VecDeque::new();

        collect_stdout_lines(&mut buffer, b"{\"a\":", &mut lines);
        assert!(lines.is_empty());

        collect_stdout_lines(&mut buffer, b"1}\r\n\n{\"b\":2}\n", &mut lines);
        assert_eq!(lines.pop_front().as_deref(), Some("{\"a\":1}"));
        assert_eq!(lines.pop_front().as_deref(), Some("{\"b\":2}"));
        assert!(lines.is_empty());
        assert!(buffer.is_empty());
    }

    #[test]
    fn owner_error_is_valid_json_even_with_windows_paths() {
        let raw = owner_error(
            "sidecar_missing",
            r#"Could not open "C:\Program Files\app\engine.exe""#,
            "Retry from Settings → Advanced check.",
        );
        let parsed: serde_json::Value = serde_json::from_str(&raw).expect("valid owner error json");
        assert_eq!(parsed["kind"], "sidecar_missing");
        assert!(parsed["message"].as_str().unwrap().contains(r"C:\Program Files"));
    }

    #[test]
    fn ping_timeout_is_shorter_than_long_running_work() {
        assert!(request_timeout("engine.ping") < request_timeout("loop.run"));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(EngineState(Arc::new(Mutex::new(None))))
        .invoke_handler(tauri::generate_handler![ipc_call])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
