use crate::plans::{PlanError, Result};
use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager, WebviewWindow};

const MINI: &str = "focus-mini";
const EVENT: &str = "daybreak-mini";

// Allow only the built-in papers and two sampled colour channels across IPC.
#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum MiniSkin {
    Paper,
    Petal,
    Coast,
    Lilac,
    Editorial,
    Poster,
    Cinema,
    Forest,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct MiniTone {
    hue: u16,
    saturation: u8,
}

// Only the main webview owns the timer and persists sessions. No plan UUID,
// linked note, record list or notebook data crosses the window boundary.
#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MiniTimer {
    label: String,
    remaining_ms: u64,
    resumed_at: Option<u64>,
    minutes: u16,
    dark: bool,
    skin: MiniSkin,
    tone: Option<MiniTone>,
    busy: bool,
    error: bool,
}

impl MiniTimer {
    fn valid(&self) -> bool {
        self.label.chars().count() <= 120
            && (1..=180).contains(&self.minutes)
            && self.remaining_ms <= u64::from(self.minutes) * 60_000
            && self
                .tone
                .is_none_or(|tone| tone.hue < 360 && tone.saturation <= 100)
    }
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum MiniAction {
    Ready,
    Pause,
    Resume,
    Return,
    Close,
    Drag,
}

#[tauri::command]
pub async fn focus_window(
    window: WebviewWindow,
    show: bool,
    timer: Option<MiniTimer>,
) -> Result<()> {
    if window.label() != "main" {
        return Err(PlanError::Unavailable);
    }
    let popup = window.get_webview_window(MINI);
    let Some(timer) = timer else {
        if let Some(popup) = popup {
            popup.destroy().map_err(|_| PlanError::Unavailable)?;
        }
        return Ok(());
    };
    if !timer.valid() {
        return Err(PlanError::InvalidPage);
    }
    if let Some(popup) = popup {
        popup
            .emit_to(MINI, EVENT, timer)
            .map_err(|_| PlanError::Unavailable)?;
        if show && window.is_visible().unwrap_or(false) {
            popup.show().map_err(|_| PlanError::Unavailable)?;
        }
        return Ok(());
    }
    if !show {
        return Ok(());
    }
    #[cfg(desktop)]
    {
        use tauri::{PhysicalPosition, WebviewUrl, WebviewWindowBuilder};
        let popup = WebviewWindowBuilder::new(
            window.app_handle(),
            MINI,
            WebviewUrl::App("index.html?mini".into()),
        )
        .title("Daybreak · 专注")
        .inner_size(328.0, 114.0)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|_| PlanError::Unavailable)?;
        if let Ok(Some(monitor)) = window.current_monitor() {
            let work = monitor.work_area();
            let scale = monitor.scale_factor();
            let x = work.position.x + (work.size.width as i32 - (352.0 * scale) as i32).max(0);
            let y = work.position.y + (28.0 * scale) as i32;
            let _ = popup.set_position(PhysicalPosition::new(x, y));
        }
        // Hidden test hosts stay hidden. The new webview requests its initial
        // state only after installing its listener, so creation cannot race it.
        if window.is_visible().unwrap_or(false) {
            popup.show().map_err(|_| PlanError::Unavailable)?;
        }
        Ok(())
    }
    #[cfg(not(desktop))]
    Err(PlanError::Unavailable)
}

#[tauri::command]
pub async fn mini_action(window: WebviewWindow, action: MiniAction) -> Result<()> {
    if window.label() != MINI {
        return Err(PlanError::Unavailable);
    }
    #[cfg(desktop)]
    if matches!(action, MiniAction::Drag) {
        return window.start_dragging().map_err(|_| PlanError::Unavailable);
    }
    let main = window
        .get_webview_window("main")
        .ok_or(PlanError::Unavailable)?;
    if matches!(action, MiniAction::Return) && main.is_visible().unwrap_or(false) {
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
    main.emit_to("main", EVENT, action)
        .map_err(|_| PlanError::Unavailable)?;
    if matches!(action, MiniAction::Close | MiniAction::Return) {
        window.destroy().map_err(|_| PlanError::Unavailable)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::MiniTimer;
    use serde_json::{json, Value};

    fn accepts(skin: &str, tone: Value) -> bool {
        let message = json!({
            "label": "阅读", "minutes": 45, "remainingMs": 1_350_000, "resumedAt": null,
            "busy": false, "error": false, "dark": true, "skin": skin, "tone": tone
        });
        serde_json::from_value::<MiniTimer>(message).is_ok_and(|timer| timer.valid())
    }

    #[test]
    fn mini_accepts_only_known_papers_and_bounded_colour_channels() {
        for skin in [
            "paper",
            "petal",
            "coast",
            "lilac",
            "editorial",
            "poster",
            "cinema",
            "forest",
        ] {
            assert!(accepts(skin, Value::Null));
        }
        assert!(!accepts("unknown", Value::Null));
        assert!(accepts("paper", json!({"hue": 359, "saturation": 100})));
        for tone in [
            json!({"hue": 360, "saturation": 60}),
            json!({"hue": -1, "saturation": 25}),
            json!({"hue": 120, "saturation": 101}),
            json!({"hue": 80, "saturation": 50, "src": "photo.webp"}),
        ] {
            assert!(!accepts("paper", tone));
        }
    }
}
