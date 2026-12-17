"""Execute and save the single setup notebook with the project's Python."""
import os
from pathlib import Path
import sys

import nbformat
from nbclient import NotebookClient
from jupyter_client import KernelManager

ROOT = Path(__file__).resolve().parents[1]
for name, directory in {"IPYTHONDIR": "ipython", "JUPYTER_RUNTIME_DIR": "jupyter-runtime"}.items():
    path = ROOT / ".local" / directory
    path.mkdir(parents=True, exist_ok=True)
    os.environ[name] = str(path)
path = ROOT / "notebooks/01_initial_data_audit.ipynb"
notebook = nbformat.read(path, as_version=4)
manager = KernelManager(kernel_name="python3")
manager.kernel_spec.argv = [sys.executable, "-m", "ipykernel_launcher", "-f", "{connection_file}"]
client = NotebookClient(notebook, km=manager, timeout=180, resources={"metadata": {"path": str(ROOT)}})
try:
    client.execute()
finally:
    nbformat.write(notebook, path)
    if manager.has_kernel:
        manager.shutdown_kernel(now=True)
        manager.cleanup_resources()
print("Setup notebook completed. See data/prepared/setup_verification.json")
