"""The embedding model must load from the copy bundled at build time (Vercel's
file system is read-only and cold starts must not download it)."""

import fastembed
import pytest

from app import embed


@pytest.fixture
def loaded(monkeypatch):
    calls: list[dict] = []
    monkeypatch.setattr(fastembed, "TextEmbedding", lambda **kw: calls.append(kw))
    return calls


def test_uses_the_bundled_model_when_the_build_saved_one(loaded, monkeypatch, tmp_path):
    (tmp_path / "model_optimized.onnx").write_bytes(b"x")
    monkeypatch.setattr(embed, "BUNDLED_MODEL", tmp_path)
    embed.FastEmbedder()
    assert loaded == [{"model_name": embed.MODEL, "specific_model_path": str(tmp_path)}]


def test_downloads_the_model_when_there_is_no_bundled_copy(loaded, monkeypatch, tmp_path):
    monkeypatch.setattr(embed, "BUNDLED_MODEL", tmp_path / "missing")
    embed.FastEmbedder()
    assert loaded == [{"model_name": embed.MODEL}]
