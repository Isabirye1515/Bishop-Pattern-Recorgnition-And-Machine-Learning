import app as backend


def test_frontend_serves_assets_and_client_routes(monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<main>PRML app</main>")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("console.log('app')")
    monkeypatch.setattr(backend, "FRONTEND_BUILD_DIR", tmp_path)

    client = backend.app.test_client()

    assert client.get("/").data == b"<main>PRML app</main>"
    assert client.get("/chapters/1").data == b"<main>PRML app</main>"
    assert client.get("/assets/app.js").data == b"console.log('app')"
    assert client.get("/api/not-found").status_code == 404
