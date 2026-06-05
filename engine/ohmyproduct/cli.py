import typer
from ohmyproduct import __version__

app = typer.Typer(name="omp", add_completion=False, invoke_without_command=True)


@app.callback()
def main(ctx: typer.Context):
    """Run the JSON-RPC IPC server when no subcommand is supplied."""
    if ctx.invoked_subcommand is None:
        from ohmyproduct.ipc import serve
        serve()


@app.command()
def awaken():
    """Start the JSON-RPC IPC server on stdio."""
    from ohmyproduct.ipc import serve
    serve()


@app.command()
def scan(path: str = typer.Argument(..., help="Project root path"),
         mode: str = typer.Option("full", help="full or incremental")):
    """Scan a project directory and print stats."""
    from ohmyproduct.ingest.scanner import scan as do_scan
    entries, tree_hash = do_scan(path)
    typer.echo(f"Files: {len(entries)}  tree_hash: {tree_hash}  mode: {mode}")


@app.command()
def doctor():
    """Check environment dependencies."""
    import shutil, os, sys
    typer.echo(f"Python: {sys.version}")
    typer.echo(f"Playwright: {'ok' if shutil.which('playwright') else 'missing'}")
    key = os.environ.get("OMP_OPENAI_API_KEY") or os.environ.get("OPENAI_API_KEY")
    typer.echo(f"OpenAI key: {'set' if key else 'missing'}")


@app.command()
def history(project_id: int = typer.Argument(..., help="Project ID")):
    """Show loop run history for a project."""
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session, select
    from ohmyproduct.db.models import OmpLoopRun
    with Session(get_engine()) as s:
        runs = s.exec(select(OmpLoopRun).where(OmpLoopRun.project_id == project_id)).all()
    if not runs:
        typer.echo("No runs found.")
        return
    for r in runs:
        typer.echo(f"run={r.id}  state={r.state}  created={r.created_at}")


if __name__ == "__main__":
    app()
