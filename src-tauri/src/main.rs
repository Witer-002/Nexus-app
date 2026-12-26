// ============================================================
// NEXUS 2.0 · Proceso nativo de escritorio (Tauri v2)
// La interfaz vive en ../src y se sirve desde los recursos
// empaquetados. Aquí solo están los ayudantes nativos:
//   · open_external  → abrir enlaces http/https en el navegador
//   · export_backup  → guardar copia JSON con diálogo nativo
//   · import_backup  → leer copia JSON con diálogo nativo
// ============================================================
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::fs;
use std::path::PathBuf;

/// Límite defensivo para archivos importados (25 MiB).
const MAX_BACKUP_BYTES: u64 = 25 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ImportedBackup {
    name: String,
    content: String,
}

/// Abre una URL http/https en el navegador predeterminado del sistema.
/// Se rechaza cualquier otro esquema (file:, javascript:, etc.).
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    let parsed = url::Url::parse(&url).map_err(|_| "La dirección no es una URL válida.".to_string())?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err("Solo se pueden abrir enlaces http o https.".to_string()),
    }
    if parsed.host_str().is_none() {
        return Err("La URL no tiene un dominio válido.".to_string());
    }
    open::that(parsed.as_str()).map_err(|error| format!("No se pudo abrir el navegador: {error}"))
}

/// Limpia el nombre sugerido para que sea un archivo seguro en Windows.
fn safe_file_name(suggested: &str) -> String {
    let cleaned: String = suggested
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '-',
            c if c.is_control() => '-',
            c => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.').trim();
    if trimmed.is_empty() {
        return "nexus-backup.json".to_string();
    }
    if trimmed.to_ascii_lowercase().ends_with(".json") {
        trimmed.to_string()
    } else {
        format!("{trimmed}.json")
    }
}

/// Guarda una copia de seguridad JSON con el diálogo nativo «Guardar como».
/// Devuelve la ruta elegida o None si el usuario cancela.
#[tauri::command]
fn export_backup(suggested_name: String, content: String) -> Result<Option<String>, String> {
    let mut dialog = rfd::FileDialog::new()
        .set_title("Exportar copia de seguridad de NEXUS")
        .add_filter("Copia de seguridad NEXUS", &["json"]);
    if !suggested_name.trim().is_empty() {
        dialog = dialog.set_file_name(safe_file_name(&suggested_name));
    }
    let Some(mut target): Option<PathBuf> = dialog.save_file() else {
        return Ok(None);
    };
    if target.extension().is_none() {
        target.set_extension("json");
    }
    fs::write(&target, content.as_bytes())
        .map_err(|error| format!("No se pudo guardar el archivo: {error}"))?;
    Ok(Some(target.to_string_lossy().to_string()))
}

/// Abre una copia de seguridad JSON con el diálogo nativo «Abrir».
/// Devuelve el nombre y el contenido, o None si el usuario cancela.
/// La validación del contenido se hace después en JavaScript.
#[tauri::command]
fn import_backup() -> Result<Option<ImportedBackup>, String> {
    let Some(path): Option<PathBuf> = rfd::FileDialog::new()
        .set_title("Importar copia de seguridad de NEXUS")
        .add_filter("Copia de seguridad NEXUS", &["json"])
        .pick_file()
    else {
        return Ok(None);
    };
    let metadata = fs::metadata(&path).map_err(|error| format!("No se pudo leer el archivo: {error}"))?;
    if metadata.len() > MAX_BACKUP_BYTES {
        return Err("El archivo supera los 25 MB permitidos para una copia de seguridad.".to_string());
    }
    let content = fs::read_to_string(&path)
        .map_err(|error| format!("No se pudo leer el archivo como texto UTF-8: {error}"))?;
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| "copia-seguridad.json".to_string());
    Ok(Some(ImportedBackup { name, content }))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_external, export_backup, import_backup])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar NEXUS");
}
