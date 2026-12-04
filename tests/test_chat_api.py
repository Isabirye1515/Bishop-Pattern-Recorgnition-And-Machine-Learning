from types import SimpleNamespace

import app as backend


def test_chat_returns_gemini_answer_and_includes_context(monkeypatch):
    captured = {}

    class FakeModels:
        def generate_content(self, **kwargs):
            captured.update(kwargs)
            return SimpleNamespace(text="A Gemini-generated answer.")

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(
        backend.genai,
        "Client",
        lambda api_key: captured.update(api_key=api_key) or SimpleNamespace(
            models=FakeModels()
        ),
    )

    response = backend.app.test_client().post(
        "/api/chat",
        json={
            "message": "What is the posterior?",
            "concept": "Bayesian inference",
            "history": [{"role": "user", "text": "Explain the prior."}],
        },
    )

    assert response.status_code == 200
    assert response.json == {"answer": "A Gemini-generated answer."}
    assert captured["api_key"] == "test-key"
    assert captured["model"] == "gemini-3.5-flash-lite"
    assert [item.role for item in captured["contents"]] == ["user", "user"]
    assert "Bayesian inference" in captured["config"].system_instruction


def test_chat_reports_missing_backend_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    response = backend.app.test_client().post(
        "/api/chat",
        json={"message": "Explain Bayes' rule."},
    )

    assert response.status_code == 503
    assert "GEMINI_API_KEY or GOOGLE_API_KEY" in response.json["error"]


def test_chat_retries_503_until_gemini_returns_an_answer(monkeypatch):
    attempts = []
    delays = []

    class FakeModels:
        def generate_content(self, **kwargs):
            attempts.append(kwargs)
            if len(attempts) < 4:
                raise backend.errors.ServerError(503, {"error": {"message": "busy"}})
            return SimpleNamespace(text="Eventually available.")

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(backend.time, "sleep", delays.append)
    monkeypatch.setattr(
        backend.genai,
        "Client",
        lambda api_key: SimpleNamespace(models=FakeModels()),
    )

    response = backend.app.test_client().post(
        "/api/chat",
        json={"message": "Explain Bayes' rule."},
    )

    assert response.status_code == 200
    assert response.json == {"answer": "Eventually available."}
    assert len(attempts) == 4
    assert delays == [2, 4, 8]


def test_chat_rejects_empty_question():
    response = backend.app.test_client().post("/api/chat", json={"message": "  "})

    assert response.status_code == 400
    assert response.json["error"] == "Enter a question before sending."
