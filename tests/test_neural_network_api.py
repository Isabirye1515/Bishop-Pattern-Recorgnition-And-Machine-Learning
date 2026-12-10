import numpy as np
import pandas as pd

import app as backend


def test_training_response_exposes_actual_and_predicted_held_out_rows(monkeypatch):
    frame = pd.DataFrame({
        "Rooms": np.arange(40, dtype=float),
        "Price": np.arange(40, dtype=float) * 1000 + 50000,
    })
    monkeypatch.setattr(backend, "data", frame)

    response = backend.app.test_client().post(
        "/api/neural-network/train",
        json={
            "features": ["Rooms"],
            "hidden_units": 2,
            "epochs": 1,
            "random_seed": 3,
        },
    )

    assert response.status_code == 200
    assert backend.chapter5_state["model"].batch_size == 128
    test_rows = response.json["test_rows"]
    assert len(test_rows) == 6
    for row in test_rows:
        assert row["feature_values"] == {
            "Rooms": float(row["row_number"] - 1)
        }
        assert row["actual"] == frame.iloc[row["row_number"] - 1]["Price"]
        assert row["error"] == row["predicted"] - row["actual"]
        assert row["absolute_error"] == abs(row["error"])
