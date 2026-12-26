use crate::plans::{check_day, PlanError, Result};
use tauri::ipc::{InvokeBody, Request};

#[derive(Clone, Copy)]
enum ImageKind {
    Poster,
    Postcard,
}

impl ImageKind {
    fn limit(self) -> usize {
        match self {
            Self::Poster => 12 * 1024 * 1024,
            // The largest photo kept by the notebook is 2200 × 2200 RGBA.
            Self::Postcard => 20 * 1024 * 1024,
        }
    }
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
fn validate_png(bytes: &[u8], kind: ImageKind) -> Result<()> {
    let limit = kind.limit();
    if bytes.len() > limit || !bytes.ends_with(b"\x00\x00\x00\x00IEND\xaeB\x60\x82") {
        return Err(PlanError::InvalidPage);
    }
    let decoder =
        png::Decoder::new_with_limits(std::io::Cursor::new(bytes), png::Limits { bytes: limit });
    let mut reader = decoder.read_info().map_err(|_| PlanError::InvalidPage)?;
    let info = reader.info();
    let valid_size = match kind {
        ImageKind::Poster => info.width == 1080 && matches!(info.height, 1080 | 1440 | 1920),
        ImageKind::Postcard => {
            (1..=2200).contains(&info.width) && (1..=2200).contains(&info.height)
        }
    };
    if !valid_size
        || info.bit_depth != png::BitDepth::Eight
        || !matches!(info.color_type, png::ColorType::Rgba | png::ColorType::Rgb)
        || info.animation_control.is_some()
    {
        return Err(PlanError::InvalidPage);
    }
    let len = reader
        .output_buffer_size()
        .filter(|n| *n <= limit)
        .ok_or(PlanError::InvalidPage)?;
    reader
        .next_frame(&mut vec![0; len])
        .map_err(|_| PlanError::InvalidPage)?;
    reader.finish().map_err(|_| PlanError::InvalidPage)?;
    Ok(())
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
fn write_new(path: &std::path::Path, bytes: &[u8]) -> Result<()> {
    use std::io::Write;
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("png"))
    {
        return Err(PlanError::InvalidPage);
    }
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|err| {
            if err.kind() == std::io::ErrorKind::AlreadyExists {
                PlanError::Stale
            } else {
                PlanError::Unavailable
            }
        })?;
    if file.write_all(bytes).and_then(|_| file.sync_all()).is_err() {
        drop(file);
        // Remove only an incomplete file that this call created.
        let _ = std::fs::remove_file(path);
        return Err(PlanError::Unavailable);
    }
    Ok(())
}

const MAX_SET: usize = 64 * 1024 * 1024;

#[cfg(any(target_os = "windows", target_os = "macos", test))]
fn save_chosen(path: Option<std::path::PathBuf>, bytes: &[u8]) -> Result<bool> {
    let Some(mut path) = path else {
        return Ok(false);
    };
    if path.extension().is_none() {
        path.set_extension("png");
    }
    write_new(&path, bytes)?;
    Ok(true)
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
fn frames(mut data: &[u8], count: usize) -> Result<Vec<&[u8]>> {
    if !(2..=20).contains(&count) || data.len() > MAX_SET {
        return Err(PlanError::InvalidPage);
    }
    let mut pages = Vec::with_capacity(count);
    for _ in 0..count {
        let (size, rest) = data
            .split_first_chunk::<4>()
            .ok_or(PlanError::InvalidPage)?;
        let len = u32::from_le_bytes(*size) as usize;
        let (page, remainder) = rest.split_at_checked(len).ok_or(PlanError::InvalidPage)?;
        validate_png(page, ImageKind::Poster)?;
        pages.push(page);
        data = remainder;
    }
    if !data.is_empty() {
        return Err(PlanError::InvalidPage);
    }
    Ok(pages)
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
fn write_set(parent: &std::path::Path, name: &str, pages: &[&[u8]]) -> Result<()> {
    // Keep a series together. Never reuse a folder, even after a repeated export.
    let mut target = parent.join(name);
    let mut suffix = 1;
    loop {
        match std::fs::create_dir(&target) {
            Ok(()) => break,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists && suffix < 1000 => {
                suffix += 1;
                target = parent.join(format!("{name} ({suffix})"));
            }
            Err(_) => return Err(PlanError::Unavailable),
        }
    }
    let mut saved = Vec::new();
    for (i, bytes) in pages.iter().enumerate() {
        let path = target.join(format!("{:02}.png", i + 1));
        if let Err(err) = write_new(&path, bytes) {
            for owned in saved {
                let _ = std::fs::remove_file(owned);
            }
            let _ = std::fs::remove_dir(target);
            return Err(err);
        }
        saved.push(path);
    }
    Ok(())
}

#[tauri::command]
pub async fn save_poster(request: Request<'_>) -> Result<bool> {
    save_image(request, ImageKind::Poster).await
}

#[tauri::command]
pub async fn save_postcard(request: Request<'_>) -> Result<bool> {
    save_image(request, ImageKind::Postcard).await
}

async fn save_image(request: Request<'_>, kind: ImageKind) -> Result<bool> {
    let day = request
        .headers()
        .get("x-daybreak-date")
        .and_then(|v| v.to_str().ok())
        .ok_or(PlanError::InvalidDay)?;
    check_day(day)?;
    let count = match kind {
        ImageKind::Postcard => 1,
        ImageKind::Poster => request
            .headers()
            .get("x-daybreak-pages")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<usize>().ok())
            .filter(|c| (1..=20).contains(c))
            .ok_or(PlanError::InvalidPage)?,
    };
    let limit = if count > 1 { MAX_SET } else { kind.limit() };
    let bytes = match request.body() {
        InvokeBody::Raw(bytes) if bytes.len() <= limit => bytes.clone(),
        _ => return Err(PlanError::InvalidPage),
    };
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        // No path is accepted from the webview. Cancellation is not an error.
        let (title, name) = match kind {
            ImageKind::Poster => ("保存日签", format!("Daybreak-{day}")),
            ImageKind::Postcard => {
                // Match the position shown in the viewer so saving several
                // pictures from the same day doesn't suggest the same name.
                let number = request
                    .headers()
                    .get("x-daybreak-picture")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|s| s.parse::<u16>().ok())
                    .filter(|n| *n > 0)
                    .ok_or(PlanError::InvalidPage)?;
                ("保存图片", format!("Daybreak-明信片-{day}-{number:02}"))
            }
        };
        tauri::async_runtime::spawn_blocking(move || {
            if count > 1 {
                let pages = frames(&bytes, count)?;
                let Some(dir) = rfd::FileDialog::new()
                    .set_title("选择日签组图的保存位置")
                    .pick_folder()
                else {
                    return Ok(false);
                };
                write_set(&dir, &name, &pages)?;
                return Ok(true);
            }
            validate_png(&bytes, kind)?;
            let path = rfd::FileDialog::new()
                .set_title(title)
                .add_filter("PNG 图片", &["png"])
                .set_file_name(format!("{name}.png"))
                .save_file();
            save_chosen(path, &bytes)
        })
        .await
        .map_err(|_| PlanError::Unavailable)?
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (bytes, count);
        Err(PlanError::Unavailable)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn png(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut bytes, width, height);
            encoder.set_color(png::ColorType::Rgba);
            let mut writer = encoder.write_header().unwrap();
            writer
                .write_image_data(&vec![232; (width * height * 4) as usize])
                .unwrap();
        }
        bytes
    }

    #[test]
    fn rejects_arbitrary_data_and_does_not_replace_files() {
        let bytes = png(1080, 1440);
        validate_png(&bytes, ImageKind::Poster).unwrap();
        assert!(validate_png(&bytes[8..], ImageKind::Poster).is_err());
        assert!(validate_png(&bytes[..bytes.len() - 10], ImageKind::Poster).is_err());
        assert!(validate_png(&png(10, 10), ImageKind::Poster).is_err());
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("a.png");
        write_new(&path, &bytes).unwrap();
        assert_eq!(write_new(&path, &[]), Err(PlanError::Stale));
        assert_eq!(std::fs::read(&path).unwrap(), bytes);
        assert_eq!(
            write_new(&path.with_extension("txt"), &bytes),
            Err(PlanError::InvalidPage)
        );
    }

    #[test]
    fn accepts_uncropped_postcards_without_relaxing_poster_limits() {
        let bytes = png(1024, 683);
        validate_png(&bytes, ImageKind::Postcard).unwrap();
        validate_png(&png(760, 2200), ImageKind::Postcard).unwrap();
        assert!(validate_png(&bytes, ImageKind::Poster).is_err());
        assert!(validate_png(&png(2201, 1), ImageKind::Postcard).is_err());
        assert!(validate_png(&png(1, 2201), ImageKind::Postcard).is_err());
        assert!(validate_png(&bytes[..bytes.len() - 1], ImageKind::Postcard).is_err());
        let mut damaged = bytes.clone();
        let middle = damaged.len() / 2;
        damaged[middle] ^= 1;
        assert!(validate_png(&damaged, ImageKind::Postcard).is_err());
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("明信片.png");
        assert_eq!(save_chosen(None, &bytes), Ok(false));
        assert!(dir.path().read_dir().unwrap().next().is_none());
        assert_eq!(
            save_chosen(Some(dir.path().join("明信片")), &bytes),
            Ok(true)
        );
        assert_eq!(
            save_chosen(Some(path.clone()), &damaged),
            Err(PlanError::Stale)
        );
        assert_eq!(std::fs::read(&path).unwrap(), bytes);
    }

    #[test]
    fn validates_whole_series_and_isolates_each_export() {
        let bytes = png(1080, 1080);
        let mut combined = Vec::new();
        for _ in 0..2 {
            combined.extend_from_slice(&(bytes.len() as u32).to_le_bytes());
            combined.extend_from_slice(&bytes);
        }
        assert!(frames(&combined, 1).is_err());
        assert!(frames(&combined, 3).is_err());
        assert!(frames(&combined[1..], 2).is_err());
        let pages = frames(&combined, 2).unwrap();
        let dir = tempfile::tempdir().unwrap();
        for _ in 0..2 {
            write_set(dir.path(), "Daybreak", &pages).unwrap()
        }
        for name in ["Daybreak/01.png", "Daybreak/02.png", "Daybreak (2)/02.png"] {
            assert_eq!(std::fs::read(dir.path().join(name)).unwrap(), bytes);
        }
        combined.push(0);
        assert!(frames(&combined, 2).is_err());
    }

    #[test]
    #[ignore = "requires real WebView2 exports from the poster checks"]
    fn round_trip_rendered_posters() {
        let dir = tempfile::tempdir().unwrap();
        let mut count = 0;
        for file in std::fs::read_dir("../test-results/posters")
            .unwrap()
            .flatten()
        {
            if file.path().extension().is_some_and(|ext| ext == "png") {
                let data = std::fs::read(file.path()).unwrap();
                validate_png(&data, ImageKind::Poster).unwrap();
                let out = dir.path().join(file.file_name());
                write_new(&out, &data).unwrap();
                assert_eq!(std::fs::read(out).unwrap(), data);
                count += 1;
            }
        }
        assert!(count >= 5);
    }

    fn check_postcard_export(input: &str) {
        let bytes = std::fs::read(input).unwrap();
        validate_png(&bytes, ImageKind::Postcard).unwrap();
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("daybreak.png");
        assert_eq!(save_chosen(Some(file.clone()), &bytes), Ok(true));
        assert_eq!(std::fs::read(file).unwrap(), bytes);
    }

    #[test]
    #[ignore = "requires a real export from --postcards-only"]
    fn round_trip_rendered_postcard() {
        check_postcard_export("../test-results/postcard-export.png");
    }

    #[test]
    #[ignore = "requires a photo export from --postcards-only --live-photos"]
    fn round_trip_rendered_photo() {
        check_postcard_export("../test-results/photo-export.png");
    }
}
