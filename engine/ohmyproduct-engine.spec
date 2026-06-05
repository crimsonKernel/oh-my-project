# PyInstaller spec for ohmyproduct-engine sidecar
import sys
from pathlib import Path
from PyInstaller.building.build_main import Analysis, PYZ, EXE

conda_bin = Path(sys.prefix) / 'Library' / 'bin'
runtime_dlls = [
    (str(conda_bin / name), '.')
    for name in [
        'ffi.dll',
        'sqlite3.dll',
        'libcrypto-3-x64.dll',
        'libssl-3-x64.dll',
        'libexpat.dll',
        'liblzma.dll',
        'libbz2.dll',
    ]
    if (conda_bin / name).exists()
]

a = Analysis(
    ['ohmyproduct/cli.py'],
    pathex=['.'],
    binaries=runtime_dlls,
    datas=[],
    hiddenimports=[
        'ohmyproduct.db.models',
        'ohmyproduct.memory.store',
        'ohmyproduct.ingest.scanner',
        'ohmyproduct.ingest.summarizer',
        'ohmyproduct.ingest.snapshot',
        'ohmyproduct.reason.agents',
        'ohmyproduct.reason.arbiter',
        'ohmyproduct.reason.artifacts',
        'ohmyproduct.compile.compiler',
        'ohmyproduct.verify.runner',
        'ohmyproduct.observe.browser',
        'ohmyproduct.observe.vision',
        'ohmyproduct.adapter.dispatch',
        'sqlmodel', 'alembic', 'openai', 'playwright',
    ],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, a.binaries, a.datas,
    name='ohmyproduct-engine',
    console=True,
    strip=False,
)
