"""F10: build the public demo workspace from the labelled sample data.

The demo runs the real pipeline (grouping, scoring, evidence checks) but with
SampleDataLLM, an offline stand-in that answers from the sample labels and from
hand-written names and insights. So building and visiting the demo makes no
LLM requests and cannot use up the free limit.

Usage: python -m app.demo   (rebuilds the demo workspace from scratch)
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

from .ask import answer_question, save_question
from .connectors.base import Product, Review
from .db import Conn, connect
from .embed import Embedder, default_embedder
from .llm import Completion
from .pipeline import Deps, run_analysis
from .sync import save_page, update_products

DATA = Path(__file__).resolve().parents[1] / "data" / "sample_reviews.jsonl"
DEMO_URL = "https://sample-store.example"

CANNED: dict[tuple[str, str], tuple[str, str, str]] = {
    ("Everyday Cotton T-Shirt", "sizing"): (
        "Runs small",
        "Customers report that the shirt runs small and feels tight across the chest and shoulders.",
        "Update the size guide and suggest ordering one size up.",
    ),
    ("Everyday Cotton T-Shirt", "quality"): (
        "Shrinks after washing",
        "Customers report that the shirt shrinks after the first wash, even on a cold cycle.",
        "Ask the supplier whether the fabric is pre-shrunk and add clear washing instructions to the listing.",
    ),
    ("Trail Hoodie", "quality"): (
        "Zip breaks quickly",
        "Customers report that the zip breaks, jams or comes off its track soon after purchase.",
        "Inspect the zips in current stock, raise zip quality with the supplier and offer replacements.",
    ),
    ("Trail Hoodie", "wrong_description"): (
        "Colour differs from photos",
        "Customers report that the colour looks darker or different from the product photos.",
        "Retake the product photos in natural light and describe the colour in the listing text.",
    ),
    ("Steel Water Bottle 750 ml", "quality"): (
        "Lid leaks",
        "Customers report that the lid leaks, sometimes onto other items in their bag.",
        "Test lids from current stock for leaks and pause sales of any batch that fails.",
    ),
    ("Steel Water Bottle 750 ml", "packaging"): (
        "Arrives dented",
        "Customers report that the bottle arrives dented or scratched in a thin box.",
        "Add padding to the shipping box and check how parcels are packed.",
    ),
    ("Commuter Backpack", "delivery"): (
        "Slow delivery",
        "Customers report that delivery takes much longer than expected, without tracking updates.",
        "Show realistic delivery times on the product page and review the shipping carrier.",
    ),
    ("Commuter Backpack", "service"): (
        "No reply from support",
        "Customers report that support does not answer their messages about returns.",
        "Set up an auto-reply with return steps and answer open support messages first.",
    ),
    ("Commuter Backpack", "price"): (
        "Feels overpriced",
        "Customers report that the bag works well but feels expensive for what it offers.",
        "Explain the bag's materials and warranty on the product page, or test a lower price.",
    ),
}


# F12 example questions for the demo. Answers are written in advance; citations are
# chosen from the reviews retrieval returns, and the real checks still apply.
DEMO_QUESTIONS: dict[str, tuple[str, list[str]]] = {
    "Why are customers unhappy with the Trail Hoodie?": (
        "Most complaints are about the zip: customers say it breaks, jams or comes off its track soon after "
        "they buy the hoodie. Others say the colour looks darker than in the product photos.",
        ["zip", "colour", "photos", "pictures", "navy", "grey"],
    ),
    "Does the Everyday Cotton T-Shirt fit true to size?": (
        "No. Customers keep saying it runs small and feels tight across the chest and shoulders, and several "
        "had to exchange it for a bigger size. Some also say it shrinks after washing.",
        ["small", "size", "tight", "snug", "shrank", "shrunk", "shrinks"],
    ),
    "What do customers like about the water bottle?": (
        "Customers like that it keeps drinks cold all day and coffee hot, and that there is no metal taste. "
        "The main problem they report is a lid that leaks.",
        ["cold", "hot", "ice", "metal", "leak"],
    ),
    "What do customers say about the laptop charger?": ("", []),
}


class SampleDataLLM:
    model = "sample-data (no LLM)"

    def __init__(self, labels: dict[str, dict[str, Any]]) -> None:
        self.labels = labels  # review text -> label
        self.calls = 0

    def complete_json(self, system: str, user: str, *, name: str) -> Completion:
        self.calls += 1
        data = json.loads(user)
        if name.startswith("classify"):
            out = []
            for r in data["reviews"]:
                label = self.labels[r["text"]]
                out.append({"review_id": r["id"], "type": label["type"], "sentiment": label["sentiment"],
                            "severity": label["severity"], "confidence": 0.95})
            return Completion(json.dumps({"results": out}), 0)
        if name.startswith("ask"):
            answer, words = DEMO_QUESTIONS.get(data["question"], ("", []))
            cites = [r["id"] for r in data["reviews"] if any(w in r["text"].lower() for w in words)][:8]
            return Completion(json.dumps({"answer": answer, "citations": cites, "enough_evidence": bool(answer)}), 0)
        if name == "name-topics":
            names = [{"id": g["id"], "name": CANNED.get((g["product"], g["type"]), ("Recurring problem",))[0]}
                     for g in data["groups"]]
            return Completion(json.dumps({"names": names}), 0)
        canned = CANNED.get((data["product"], data["problem_type"]))
        _, problem, action = canned or ("", "Customers report a recurring problem with this product.",
                                        "Read the supporting reviews and decide on a fix.")
        ids = [r["id"] for r in data["reviews"]][:5]
        return Completion(json.dumps({"problem": problem, "action": action, "evidence_ids": ids}), 0)


# Pictures are served by the web app (apps/web/public/products), prices match store/catalog.json.
DEMO_PRODUCTS = {
    "101": Product("101", "/products/tshirt-front.jpg", "$24.00"),
    "102": Product("102", "/products/hoodie-blue.jpg", "$59.00"),
    "103": Product("103", "/products/bottle-front.jpg", "$29.00"),
    "104": Product("104", "/products/backpack-front.jpg", "$89.00"),
}


class JsonlConnector:
    def __init__(self, rows: list[dict[str, Any]]) -> None:
        self.rows = rows

    def test_connection(self) -> bool:
        return True

    def fetch_reviews(self, page: int) -> list[dict[str, Any]]:
        return self.rows if page == 1 else []

    def fetch_products(self, external_ids: list[str]) -> list[Product]:
        return [DEMO_PRODUCTS[i] for i in external_ids]

    def normalize(self, raw: dict[str, Any]) -> Review:
        from datetime import datetime

        return Review(raw["external_id"], raw["product_id"], raw["product_name"], raw["text"], raw["rating"],
                      raw["reviewer_email"], datetime.fromisoformat(raw["reviewed_at"]))


def load_rows() -> list[dict[str, Any]]:
    return [json.loads(line) for line in DATA.read_text().splitlines() if line.strip()]


def build_demo(conn: Conn, embedder: Embedder | None = None) -> dict[str, Any]:
    rows = load_rows()
    conn.execute("delete from workspaces where is_demo")
    ws = conn.execute(
        "insert into workspaces (name, is_demo) values ('Sample Outdoor Store (sample data)', true) returning id"
    ).fetchone()["id"]  # type: ignore[index]
    store = conn.execute(
        """insert into stores (workspace_id, platform, url, last_synced_at)
           values (%s, 'demo', %s, now()) returning *""",
        (ws, DEMO_URL),
    ).fetchone()
    assert store
    connector = JsonlConnector(rows)
    save_page(conn, store, connector, rows)
    update_products(conn, store, connector)
    job = conn.execute(
        "insert into jobs (workspace_id, store_id, type, status) values (%s, %s, 'analyze', 'running') returning *",
        (ws, store["id"]),
    ).fetchone()
    assert job
    conn.commit()
    llm = SampleDataLLM({r["text"]: r["label"] for r in rows})
    deps = Deps(conn=conn, llm=llm, embedder=embedder or default_embedder(), deadline=time.monotonic() + 3600)
    run_analysis(deps, job)
    conn.execute("update jobs set status = 'done' where id = %s and workspace_id = %s", (job["id"], ws))
    # Show both states in the demo: the top insight approved, the rest still drafts.
    top = conn.execute(
        """select i.id from insights i join topics t on t.id = i.topic_id
           where i.workspace_id = %s order by t.score desc limit 1""", (ws,)).fetchone()
    if top:
        conn.execute("update insights set status = 'approved' where id = %s and workspace_id = %s", (top["id"], ws))
        conn.execute(
            """insert into insight_decisions (insight_id, workspace_id, user_id, decision, reason)
               values (%s, %s, 'demo', 'approve', 'Matches what our support team hears.')""",
            (top["id"], ws),
        )
    embedder = deps.embedder
    for question in DEMO_QUESTIONS:
        result = answer_question(conn, llm, embedder, ws, question)
        save_question(conn, ws, None, question, None, result)
    counts = conn.execute(
        """select (select count(*) from reviews where workspace_id = %(w)s) as reviews,
                  (select count(*) from topics where workspace_id = %(w)s and status = 'active') as topics,
                  (select count(*) from insights where workspace_id = %(w)s) as insights,
                  (select count(*) from questions where workspace_id = %(w)s
                     and result->>'status' = 'answered') as answered_questions""",
        {"w": ws},
    ).fetchone()
    return {"workspace_id": str(ws), **(counts or {})}


if __name__ == "__main__":
    with connect() as c:
        print(build_demo(c))
