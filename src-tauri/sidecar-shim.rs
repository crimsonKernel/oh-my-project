use std::env;
use std::io::{self, BufRead, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::thread;

fn find_engine_dir() -> io::Result<PathBuf> {
    let mut starts = Vec::new();
    if let Ok(exe) = env::current_exe() {
        if let Some(parent) = exe.parent() {
            starts.push(parent.to_path_buf());
        }
    }
    if let Ok(cwd) = env::current_dir() {
        starts.push(cwd);
    }

    for start in starts {
        for ancestor in start.ancestors() {
            let candidate = ancestor.join("engine");
            if candidate.join("ohmyproduct").is_dir() && candidate.join("pyproject.toml").is_file() {
                return Ok(candidate);
            }
        }
    }

    Err(io::Error::new(
        io::ErrorKind::NotFound,
        "Could not find the local engine directory next to this app.",
    ))
}

fn python_command() -> Command {
    if let Ok(python) = env::var("OMP_PYTHON") {
        return Command::new(python);
    }
    Command::new(if cfg!(windows) { "python" } else { "python3" })
}

fn main() -> io::Result<()> {
    let engine_dir = find_engine_dir()?;

    let mut command = python_command();
    let mut child = command
        .arg("-m")
        .arg("ohmyproduct.cli")
        .arg("awaken")
        .current_dir(&engine_dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;

    let mut child_stdin = child.stdin.take().expect("child stdin");
    let child_stdout = child.stdout.take().expect("child stdout");
    let child_stderr = child.stderr.take().expect("child stderr");

    thread::spawn(move || {
        let reader = io::BufReader::new(child_stderr);
        for line in reader.lines().flatten() {
            eprintln!("{line}");
        }
    });

    let stdin_thread = thread::spawn(move || -> io::Result<()> {
        let stdin = io::stdin();
        for line in stdin.lock().lines() {
            writeln!(child_stdin, "{}", line?)?;
            child_stdin.flush()?;
        }
        Ok(())
    });

    let stdout = io::stdout();
    let mut out = stdout.lock();
    let reader = io::BufReader::new(child_stdout);
    for line in reader.lines() {
        writeln!(out, "{}", line?)?;
        out.flush()?;
    }

    let _ = stdin_thread.join();
    let _ = child.wait();
    Ok(())
}
