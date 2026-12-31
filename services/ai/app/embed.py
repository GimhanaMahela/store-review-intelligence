"""Local embeddings with FastEmbed (no API calls, no limits)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Protocol

import numpy as np

MODEL = "BAAI/bge-small-en-v1.5"  # 384 dimensions, matches review_embeddings.vector
# Written by scripts/bundle_model.py during a Vercel build. Absent elsewhere.
BUNDLED_MODEL = Path(__file__).resolve().parents[1] / "models" / "bge-small-en-v1.5"


class Embedder(Protocol):
    model: str

    def embed(self, texts: list[str]) -> np.ndarray: ...


class FastEmbedder:
    model = MODEL

    def __init__(self) -> None:
        from fastembed import TextEmbedding

        if BUNDLED_MODEL.is_dir():
            self._m = TextEmbedding(model_name=MODEL, specific_model_path=str(BUNDLED_MODEL))
        else:
            self._m = TextEmbedding(model_name=MODEL)

    def embed(self, texts: list[str]) -> np.ndarray:
        vecs = np.array(list(self._m.embed(texts)), dtype=np.float32)
        norms = np.linalg.norm(vecs, axis=1, keepdims=True)
        return vecs / np.where(norms == 0, 1, norms)


@lru_cache(maxsize=1)
def default_embedder() -> FastEmbedder:
    return FastEmbedder()
