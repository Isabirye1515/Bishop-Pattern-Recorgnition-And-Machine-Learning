import json

from flask import Flask

from workflow import knowledge_graph


class FakeNeo4jResponse:
    def __init__(self, payload):
        self.payload = payload

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def read(self):
        return json.dumps(self.payload).encode("utf-8")


def test_goals_endpoint_returns_page_instructions(monkeypatch):
    columns = [
        "goal_id",
        "goal_title",
        "step_order",
        "step_title",
        "step_instructions",
        "route",
    ]
    row = [
        "fit-polynomial-model",
        "Fit a polynomial model",
        1,
        "Fit a univariate curve",
        "Choose a feature and degree, then fit the curve.",
        "/polynomial-fit",
    ]
    payload = {"results": [{"columns": columns, "data": [{"row": row}]}], "errors": []}
    monkeypatch.setenv("NEO4J_USER", "test-user")
    monkeypatch.setenv("NEO4J_PASSWORD", "test-password")
    monkeypatch.setattr(
        knowledge_graph.urllib.request,
        "urlopen",
        lambda *_args, **_kwargs: FakeNeo4jResponse(payload),
    )

    app = Flask(__name__)
    app.register_blueprint(knowledge_graph.create_knowledge_graph_blueprint())
    response = app.test_client().get("/api/knowledge/goals")

    assert response.status_code == 200
    assert response.json["goals"][0]["steps"][0] == {
        "order": 1,
        "title": "Fit a univariate curve",
        "instructions": "Choose a feature and degree, then fit the curve.",
        "route": "/polynomial-fit",
    }
