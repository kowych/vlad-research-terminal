"""Publish local derived evidence after a successful explicit ingest, without fetching."""
import os
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = {'macro': 'macro-assess.mjs', 'news': 'news-publish.mjs'}

def publish_context(kind):
    if kind not in SCRIPTS:
        raise ValueError('Unknown context publication')
    executable = os.environ.get('RESEARCH_NODE_BINARY') or shutil.which('node')
    if not executable:
        raise RuntimeError('Node is unavailable; publish the retained context from the terminal project.')
    try:
        result = subprocess.run([executable, str(ROOT / 'scripts' / SCRIPTS[kind])], cwd=ROOT, timeout=90, check=False)
    except (OSError, subprocess.TimeoutExpired):
        raise RuntimeError('Context publication did not complete; previous published evidence remains available.') from None
    if result.returncode:
        raise RuntimeError('Context publication failed; previous published evidence remains available.')
