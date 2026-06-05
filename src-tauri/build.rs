use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::time::SystemTime;

fn main() {
    ensure_dev_sidecar();
    tauri_build::build();
}

fn ensure_dev_sidecar() {
    let profile = env::var("PROFILE").unwrap_or_default();
    let release_sidecar_requested = env::var("OMP_RELEASE_SIDECAR").ok().as_deref() == Some("1");
    let dev_sidecar_requested = env::var("OMP_DEV_SIDECAR").ok().as_deref() == Some("1");

    if release_sidecar_requested || (profile == "release" && !dev_sidecar_requested) {
        verify_release_sidecar();
        return;
    }

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let target_triple = env::var("TARGET").unwrap_or_else(|_| "x86_64-pc-windows-msvc".to_string());
    let binaries_dir = manifest_dir.join("binaries");
    let exe_suffix = if cfg!(windows) { ".exe" } else { "" };
    let sidecar = binaries_dir.join(format!("ohmyproduct-engine-{target_triple}{exe_suffix}"));

    println!("cargo:rerun-if-changed=sidecar-shim.rs");
    println!("cargo:rerun-if-changed=../engine/ohmyproduct/ipc.py");

    if sidecar_is_fresh(&sidecar, &[manifest_dir.join("sidecar-shim.rs")]) {
        return;
    }

    fs::create_dir_all(&binaries_dir).expect("create src-tauri/binaries");
    let source = manifest_dir.join("sidecar-shim.rs");
    let status = Command::new("rustc")
        .arg(&source)
        .arg("-o")
        .arg(&sidecar)
        .status()
        .expect("run rustc for ohmyproduct-engine sidecar shim");
    if !status.success() {
        panic!("failed to build ohmyproduct-engine sidecar shim");
    }
}

fn verify_release_sidecar() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let target_triple = env::var("TARGET").unwrap_or_else(|_| "x86_64-pc-windows-msvc".to_string());
    let exe_suffix = if cfg!(windows) { ".exe" } else { "" };
    let release_sidecar = manifest_dir
        .join("binaries")
        .join(format!("ohmyproduct-engine-{target_triple}{exe_suffix}"));

    println!("cargo:rerun-if-env-changed=OMP_RELEASE_SIDECAR");
    let Ok(metadata) = fs::metadata(&release_sidecar) else {
        panic!(
            "release sidecar missing at {}. Build it with engine/build-sidecar before OMP_RELEASE_SIDECAR=1 packaging.",
            release_sidecar.display()
        );
    };

    // The development shim is only a tiny Rust proxy that needs a local Python
    // checkout. A real user install must contain the standalone PyInstaller
    // engine; otherwise the app launches but users cannot actually use AI.
    if metadata.len() < 5 * 1024 * 1024 {
        panic!(
            "release sidecar at {} looks like the development shim ({} bytes), not the standalone engine. Run engine/build-sidecar before packaging, or set OMP_DEV_SIDECAR=1 only for local development.",
            release_sidecar.display(),
            metadata.len()
        );
    }
}

fn sidecar_is_fresh(sidecar: &PathBuf, inputs: &[PathBuf]) -> bool {
    let Ok(sidecar_meta) = fs::metadata(sidecar) else {
        return false;
    };
    let Ok(sidecar_modified) = sidecar_meta.modified() else {
        return false;
    };

    inputs.iter().all(|input| {
        let input_modified = fs::metadata(input)
            .and_then(|metadata| metadata.modified())
            .unwrap_or(SystemTime::UNIX_EPOCH);
        input_modified <= sidecar_modified
    })
}
