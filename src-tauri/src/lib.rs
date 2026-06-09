mod vlc;

use std::sync::{Arc, Mutex};
use tauri::State;
use vlc::VlcClient;

struct AppState {
    vlc: Mutex<Option<Arc<VlcClient>>>,
}

#[tauri::command]
fn connect_vlc(port: u16, password: String, state: State<AppState>) -> Result<String, String> {
    let client = Arc::new(VlcClient::new(port, &password));
    let mut vlc = state.vlc.lock().map_err(|e| e.to_string())?;
    *vlc = Some(client);
    Ok("connected".to_string())
}

#[tauri::command]
async fn vlc_status(state: State<'_, AppState>) -> Result<vlc::VlcStatus, String> {
    let client = state.vlc.lock().map_err(|e| e.to_string())?.clone();
    match client {
        Some(c) => c.status().await,
        None => Err("VLC not connected".to_string()),
    }
}

#[tauri::command]
async fn vlc_play(state: State<'_, AppState>) -> Result<(), String> {
    let client = state.vlc.lock().map_err(|e| e.to_string())?.clone();
    match client {
        Some(c) => c.play().await,
        None => Err("VLC not connected".to_string()),
    }
}

#[tauri::command]
async fn vlc_pause(state: State<'_, AppState>) -> Result<(), String> {
    let client = state.vlc.lock().map_err(|e| e.to_string())?.clone();
    match client {
        Some(c) => c.pause().await,
        None => Err("VLC not connected".to_string()),
    }
}

#[tauri::command]
async fn vlc_seek(seconds: i64, state: State<'_, AppState>) -> Result<(), String> {
    let client = state.vlc.lock().map_err(|e| e.to_string())?.clone();
    match client {
        Some(c) => c.seek(seconds).await,
        None => Err("VLC not connected".to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState {
            vlc: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            connect_vlc,
            vlc_status,
            vlc_play,
            vlc_pause,
            vlc_seek,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
