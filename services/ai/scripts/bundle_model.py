"""Vercel build step: save the embedding model next to the app, so the function
bundle contains it and cold starts do not download it. Copies plain files,
because the download cache is made of symlinks."""

from __future__ import annotations

import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastembed import TextEmbedding  # noqa: E402

from app.embed import BUNDLED_MODEL, MODEL, FastEmbedder  # noqa: E402

with tempfile.TemporaryDirectory() as cache:
    downloaded = TextEmbedding(model_name=MODEL, cache_dir=cache)
    source = Path(downloaded.model._model_dir)  # type: ignore[attr-defined]
    shutil.rmtree(BUNDLED_MODEL, ignore_errors=True)
    # copyfile: the cached model is readable by its owner only, and the function may run as another user
    shutil.copytree(source, BUNDLED_MODEL, copy_function=shutil.copyfile)

assert FastEmbedder().embed(["ok"]).shape == (1, 384)
size = sum(f.stat().st_size for f in BUNDLED_MODEL.rglob("*") if f.is_file())
print(f"embedding model saved: {size / 1e6:.0f} MB")
