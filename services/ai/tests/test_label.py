import importlib.util
from pathlib import Path

from app.classify import TYPES

spec = importlib.util.spec_from_file_location("label", Path(__file__).parents[1] / "scripts" / "label.py")
assert spec and spec.loader
label = importlib.util.module_from_spec(spec)
spec.loader.exec_module(label)


def test_label_types_match_classifier():
    assert label.TYPES == TYPES


def test_split_is_stable_and_ignores_spacing_and_case():
    assert label.split_for("Runs  small") == label.split_for("runs small")
    splits = {label.split_for(f"review {i}") for i in range(50)}
    assert splits == {"dev", "test"}


def test_read_reviews_keeps_only_text_and_rating(tmp_path):
    p = tmp_path / "r.csv"
    p.write_text("Review,Stars,Email\nToo small,2,a@example.com\n,5,b@example.com\nToo  small,3,c@example.com\nOk,9,\n")
    assert label.read_reviews(p) == [{"text": "Too small", "rating": 2}]
