import io
import json
import zipfile

import numpy as np
import pandas as pd

import app as backend


def test_saved_neural_network_listing_ignores_linear_model_artifacts(
    tmp_path, monkeypatch
):
    models_dir = tmp_path / "modles"
    models_dir.mkdir()
    np.savez_compressed(
        models_dir / "lin-example.npz",
        metadata=np.asarray(json.dumps({
            "version": 1,
            "model_id": "lin-example",
            "model_type": "regression",
            "feature_names": ["Rooms"],
            "target_names": ["Price"],
        })),
    )
    monkeypatch.setattr(backend, "MODELS_DIR", models_dir)
    client = backend.app.test_client()

    response = client.get("/api/neural-network/models")

    assert response.status_code == 200
    assert response.json == {"models": []}
    assert client.get("/api/neural-network/models/lin-example").status_code == 404


def test_training_response_exposes_actual_and_predicted_held_out_rows(monkeypatch):
    frame = pd.DataFrame({
        "Rooms": np.arange(40, dtype=float),
        "Price": np.arange(40, dtype=float) * 1000 + 50000,
    })
    monkeypatch.setattr(backend, "data", frame)
    client = backend.app.test_client()
    assert client.post(
        "/api/neural-network/configure",
        json={"architecture": [1, 2, 1]},
    ).status_code == 200
    assert client.post(
        "/api/neural-network/dataset",
        json={
            "inputs": [[float(index)] for index in range(6)],
            "targets": [[float(index)] for index in range(6)],
        },
    ).status_code == 200

    response = client.post(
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
    model_info = client.get("/api/neural-network/model")
    assert model_info.status_code == 200
    assert model_info.json["trained"] is True
    assert model_info.json["mode"] == "melbourne"
    assert model_info.json["input_features"] == ["Rooms"]
    test_rows = response.json["test_rows"]
    assert len(test_rows) == 6
    for row in test_rows:
        assert row["feature_values"] == {
            "Rooms": float(row["row_number"] - 1)
        }
        assert row["actual"] == frame.iloc[row["row_number"] - 1]["Price"]
        assert row["error"] == row["predicted"] - row["actual"]
        assert row["absolute_error"] == abs(row["error"])
    evaluation = client.post("/api/neural-network/evaluate")
    assert evaluation.status_code == 200
    assert evaluation.json["observations"] == 6
    assert len(evaluation.json["predictions"]) == 6


def test_training_selects_numeric_features_targets_and_exact_training_rows(monkeypatch):
    rows = np.arange(30, dtype=float)
    frame = pd.DataFrame({
        "Feature A": rows,
        "Feature B": rows * 2,
        "Target A": rows + 5,
        "Target B": rows - 3,
        "Category": ["area"] * len(rows),
    })
    monkeypatch.setattr(backend, "data", frame)
    client = backend.app.test_client()

    options = client.get("/api/neural-network/features")
    assert options.status_code == 200
    assert options.json["features"] == [
        "Feature A", "Feature B", "Target A", "Target B",
    ]
    assert options.json["total_rows"] == 30

    response = client.post(
        "/api/neural-network/train",
        json={
            "features": ["Feature A", "Feature B"],
            "targets": ["Target A", "Target B"],
            "train_rows": 12,
            "hidden_units": 3,
            "epochs": 2,
            "random_seed": 4,
        },
    )

    assert response.status_code == 200
    assert response.json["features"] == ["Feature A", "Feature B"]
    assert response.json["targets"] == ["Target A", "Target B"]
    assert response.json["training_rows"] == 12
    assert response.json["validation_rows"] == 9
    assert response.json["test_rows_count"] == 9
    assert set(response.json["metrics_by_target"]) == {"Target A", "Target B"}
    assert set(response.json["test_rows"][0]["actual_by_target"]) == {
        "Target A", "Target B",
    }
    assert backend.chapter5_state["model"].output_size == 2
    assert backend.chapter5_state["preprocessor"].target_names == [
        "Target A", "Target B",
    ]


def test_training_rejects_a_feature_that_is_also_a_target(monkeypatch):
    monkeypatch.setattr(backend, "data", pd.DataFrame({
        "Feature": np.arange(8, dtype=float),
        "Target": np.arange(8, dtype=float) ** 2,
    }))
    response = backend.app.test_client().post(
        "/api/neural-network/train",
        json={
            "features": ["Feature", "Target"],
            "targets": ["Target"],
            "train_rows": 4,
            "epochs": 1,
        },
    )
    assert response.status_code == 400
    assert "both an input feature and a target" in response.json["error"]


def test_multidimensional_studio_can_train_selected_csv_columns_and_rows(
    tmp_path, monkeypatch
):
    models_dir = tmp_path / "modles"
    monkeypatch.setattr(backend, "MODELS_DIR", models_dir)
    rows = np.arange(24, dtype=float)
    monkeypatch.setattr(backend, "data", pd.DataFrame({
        "Input A": rows,
        "Input B": rows * 0.5,
        "Output A": rows + 2,
        "Output B": rows**2,
    }))
    client = backend.app.test_client()
    configured = client.post(
        "/api/neural-network/configure",
        json={"architecture": [2, 4, 2], "task_type": "regression"},
    )
    assert configured.status_code == 200

    dataset = client.post(
        "/api/neural-network/dataset/from-csv",
        json={
            "features": ["Input A", "Input B"],
            "targets": ["Output A", "Output B"],
            "train_rows": 12,
            "random_seed": 5,
        },
    )
    assert dataset.status_code == 200
    assert dataset.json["training_rows"] == 12
    assert dataset.json["validation_rows"] == 6
    assert dataset.json["test_rows"] == 6

    trained = client.post(
        "/api/neural-network/train",
        json={"data_mode": "custom", "epochs": 2},
    )
    assert trained.status_code == 200
    assert trained.json["shapes"]["train_inputs"] == [12, 2]
    assert trained.json["shapes"]["validation_inputs"] == [6, 2]
    assert trained.json["shapes"]["test_inputs"] == [6, 2]
    assert backend.chapter5_state["preprocessor"].feature_names == [
        "Input A", "Input B",
    ]
    assert backend.chapter5_state["preprocessor"].target_names == [
        "Output A", "Output B",
    ]
    model_info = client.get("/api/neural-network/model")
    assert model_info.json["input_features"] == ["Input A", "Input B"]
    assert model_info.json["target_names"] == ["Output A", "Output B"]

    exported = client.post("/api/neural-network/export")
    assert exported.status_code == 200
    model_id = exported.headers["X-Model-Id"]
    saved = client.get(f"/api/neural-network/models/{model_id}")
    assert saved.status_code == 200
    assert saved.json["input_features"] == ["Input A", "Input B"]
    assert saved.json["target_names"] == ["Output A", "Output B"]
    test_rows = client.get(
        f"/api/neural-network/models/{model_id}/test-rows"
    )
    assert test_rows.status_code == 200
    assert len(test_rows.json["rows"]) == 6
    assert set(test_rows.json["rows"][0]["feature_values"]) == {"Input A", "Input B"}
    assert set(test_rows.json["rows"][0]["actual_targets"]) == {
        "Output A", "Output B",
    }
    prediction = client.post(
        f"/api/neural-network/models/{model_id}/predict",
        json={"Input A": 4.0, "Input B": 2.0},
    )
    assert prediction.status_code == 200
    assert prediction.json["shape"] == [1, 2]


def test_multidimensional_configure_train_predict_and_step_trace(tmp_path, monkeypatch):
    models_dir = tmp_path / "modles"
    monkeypatch.setattr(backend, "MODELS_DIR", models_dir)
    client = backend.app.test_client()
    rng = np.random.default_rng(23)
    X = rng.normal(size=(24, 3))
    y = np.column_stack((X[:, 0] + X[:, 1], X[:, 1] - X[:, 2]))

    configured = client.post(
        "/api/neural-network/configure",
        json={
            "architecture": [3, 5, 4, 2],
            "task_type": "regression",
            "learning_rate": 0.02,
            "random_seed": 3,
        },
    )
    assert configured.status_code == 200
    assert configured.json["architecture"] == [3, 5, 4, 2]

    dataset = client.post(
        "/api/neural-network/dataset",
        json={"inputs": X.tolist(), "targets": y.tolist(), "random_seed": 3},
    )
    assert dataset.status_code == 200
    assert dataset.json["target_shape"] == [24, 2]

    trained = client.post(
        "/api/neural-network/train",
        json={"data_mode": "custom", "epochs": 3},
    )
    assert trained.status_code == 200
    assert trained.json["shapes"]["predictions"][1] == 2
    assert np.asarray(trained.json["predictions"]).shape[1] == 2
    model_info = client.get("/api/neural-network/model")
    assert model_info.json["trained"] is True
    assert model_info.json["mode"] == "custom"
    assert model_info.json["input_features"] == ["input_1", "input_2", "input_3"]

    predicted = client.post(
        "/api/neural-network/predict",
        json={"inputs": [0.2, -0.5, 0.7]},
    )
    assert predicted.status_code == 200
    assert predicted.json["shape"] == [1, 2]

    trace = client.post(
        "/api/neural-network/step-trace",
        json={"sample_index": 0, "include_hessian": False},
    )
    assert trace.status_code == 200
    assert len(trace.json["activations"]) == 3
    assert len(trace.json["jacobian"]["dY_dX"]) == 2
    assert len(trace.json["jacobian"]["dY_dZ1"]) == 2
    assert len(trace.json["jacobian"]["dY_dZ1"][0]) == 5
    assert len(trace.json["jacobian"]["dZ1_dW1"]) == 5
    assert len(trace.json["jacobian"]["dZ1_dW1"][0]) == 15
    assert trace.json["parameters_updated"] is True
    assert trace.json["optimizer_used"] == "sgd"

    exported = client.post("/api/neural-network/export")
    assert exported.status_code == 200
    model_id = exported.headers["X-Model-Id"]
    assert (models_dir / f"{model_id}.npz").is_file()
    with zipfile.ZipFile(io.BytesIO(exported.data)) as archive:
        assert set(archive.namelist()) == {"model.npz", "inference.py"}

    saved_models = client.get("/api/neural-network/models")
    assert saved_models.status_code == 200
    assert [item["model_id"] for item in saved_models.json["models"]] == [model_id]
    saved_model = client.get(f"/api/neural-network/models/{model_id}")
    assert saved_model.json["test_samples"] > 0

    saved_prediction = client.post(
        f"/api/neural-network/models/{model_id}/predict",
        json={"inputs": [0.2, -0.5, 0.7]},
    )
    assert saved_prediction.status_code == 200
    assert saved_prediction.json["shape"] == [1, 2]
    saved_evaluation = client.post(
        f"/api/neural-network/models/{model_id}/evaluate",
        json={},
    )
    assert saved_evaluation.status_code == 200
    assert saved_evaluation.json["observations"] == saved_model.json["test_samples"]


def test_multiclass_dataset_rejects_out_of_range_targets():
    client = backend.app.test_client()
    configured = client.post(
        "/api/neural-network/configure",
        json={
            "architecture": [2, 3],
            "task_type": "multiclass",
        },
    )
    assert configured.status_code == 200
    dataset = client.post(
        "/api/neural-network/dataset",
        json={
            "inputs": [[0.0, 0.0], [1.0, 0.0], [0.0, 1.0]],
            "targets": [0, 1, 3],
        },
    )
    assert dataset.status_code == 400
    assert "Class labels" in dataset.json["error"]
