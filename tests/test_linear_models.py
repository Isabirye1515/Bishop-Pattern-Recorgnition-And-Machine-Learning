import numpy as np
import pandas as pd
from flask import Flask

from linear_models.api import create_linear_models_blueprint
from linear_models.artifact import load_linear_artifact, save_linear_artifact
from linear_models.models import (
    LinearPreprocessor,
    LinearRegressionModel,
    LogisticRegressionModel,
    bayesian_linear_predictive,
)


def test_least_squares_supports_multiple_targets_and_stable_ridge():
    X = np.arange(30, dtype=float).reshape(10, 3)
    weights = np.array([[1.0, -2.0], [0.5, 1.0], [-1.0, 0.25]])
    targets = X @ weights + np.array([3.0, -1.0])
    model = LinearRegressionModel().fit(X, targets)

    np.testing.assert_allclose(model.predict(X), targets, atol=1e-10)
    assert model.weights.shape == (4, 2)
    assert model.evaluate(X, targets)["r2"] > 0.999999

    ridge = LinearRegressionModel(ridge=0.1).fit(X, targets)
    assert np.isfinite(ridge.weights).all()


def test_gradient_descent_and_polynomial_preprocessing():
    raw_X = np.linspace(-2, 2, 50).reshape(-1, 1)
    raw_y = 1.5 * raw_X**2 - 0.7 * raw_X + 2.0
    prep = LinearPreprocessor(["x"], ["y"], degree=2).fit(raw_X[:35], raw_y[:35])
    X = prep.transform_features(raw_X)
    y = prep.transform_targets(raw_y)
    model = LinearRegressionModel().fit(
        X[:35],
        y[:35],
        solver="gradient_descent",
        learning_rate=0.05,
        epochs=500,
        optimizer="adam",
        validation_data=(X[35:], y[35:]),
    )
    assert len(model.training_loss) == 500
    assert model.loss(X, y) < 0.01


def test_bayesian_regression_returns_positive_predictive_variance():
    X = np.linspace(-1, 1, 16).reshape(-1, 1)
    y = 2 * X + 1
    result = bayesian_linear_predictive(X, y, np.array([[-2.0], [0.0], [2.0]]))
    assert result["mean"].shape == (3, 1)
    assert np.all(result["variance"] > 0)
    assert result["variance"][0, 0] > result["variance"][1, 0]


def test_binary_and_multiclass_logistic_models():
    X = np.array([[-2.0], [-1.0], [1.0], [2.0]])
    y = np.array([0, 0, 1, 1])
    binary = LogisticRegressionModel().fit(
        X, y, learning_rate=0.1, epochs=400, optimizer="batch"
    )
    np.testing.assert_array_equal(binary.predict(X), y)
    assert binary.predict_proba(X).shape == (4, 2)
    assert binary.evaluate(X, y)["accuracy"] == 1.0

    multi_X = np.array([[-2.0], [-1.0], [1.0], [2.0], [5.0], [6.0]])
    multi_y = np.array(["a", "a", "b", "b", "c", "c"])
    multiclass = LogisticRegressionModel().fit(
        multi_X, multi_y, learning_rate=0.1, epochs=700, optimizer="adam"
    )
    assert multiclass.predict_proba(multi_X).shape == (6, 3)
    assert multiclass.evaluate(multi_X, multi_y)["confusion_matrix"] == [
        [2, 0, 0], [0, 2, 0], [0, 0, 2],
    ]


def test_linear_artifact_preserves_feature_order_and_reload(tmp_path):
    raw_X = np.column_stack((np.arange(12.0), np.arange(12.0) ** 2))
    raw_y = np.column_stack((raw_X[:, 0] + 1, raw_X[:, 1] - 3))
    preprocessor = LinearPreprocessor(["rooms", "distance"], ["y1", "y2"]).fit(
        raw_X[:8], raw_y[:8]
    )
    model = LinearRegressionModel().fit(
        preprocessor.transform_features(raw_X[:8]),
        preprocessor.transform_targets(raw_y[:8]),
    )
    path = save_linear_artifact(
        tmp_path / "linear.npz",
        model,
        preprocessor,
        model_id="lin-test",
        test_inputs=raw_X[8:],
        test_targets=raw_y[8:],
    )
    loaded, loaded_preprocessor, metadata = load_linear_artifact(path)
    assert metadata["model_id"] == "lin-test"
    assert loaded_preprocessor.feature_names == ["rooms", "distance"]
    np.testing.assert_allclose(
        loaded.predict(loaded_preprocessor.transform_features(raw_X[8:])),
        model.predict(preprocessor.transform_features(raw_X[8:])),
    )


def test_linear_models_api_trains_csv_and_exports_held_out_rows(tmp_path):
    raw = np.arange(24, dtype=float)
    frame = pd.DataFrame({
        "feature_a": raw,
        "feature_b": raw * 0.5,
        "target_a": raw + 2,
        "target_b": raw**2,
    })
    app = Flask(__name__)
    app.register_blueprint(
        create_linear_models_blueprint(lambda: frame, tmp_path / "modles")
    )
    client = app.test_client()
    assert client.post("/api/linear-models/configure", json={
        "model_type": "regression",
        "solver": "least_squares",
        "polynomial_degree": 1,
    }).status_code == 200
    dataset = client.post("/api/linear-models/dataset/from-csv", json={
        "features": ["feature_a", "feature_b"],
        "targets": ["target_a", "target_b"],
        "train_rows": 12,
    })
    assert dataset.status_code == 200
    trained = client.post("/api/linear-models/train", json={})
    assert trained.status_code == 200
    assert trained.json["shapes"]["train_inputs"] == [12, 2]
    exported = client.post("/api/linear-models/export", json={})
    model_id = exported.json["model_id"]
    rows = client.get(f"/api/linear-models/models/{model_id}/test-rows")
    assert rows.status_code == 200
    assert rows.json["rows"][0]["feature_values"].keys() == {"feature_a", "feature_b"}
    prediction = client.post(
        f"/api/linear-models/models/{model_id}/predict",
        json={"feature_a": 1.0, "feature_b": 0.5},
    )
    assert prediction.status_code == 200
    assert len(prediction.json["target_names"]) == 2
    evaluation = client.post(f"/api/linear-models/models/{model_id}/evaluate", json={})
    assert evaluation.status_code == 200
    assert evaluation.json["observations"] == rows.json["rows"].__len__()


def test_linear_models_api_trains_binary_classification(tmp_path):
    rng = np.random.default_rng(42)
    X = rng.normal(size=(90, 2))
    y = (X[:, 0] + 0.4 * X[:, 1] > 0).astype(int)
    app = Flask(__name__)
    app.register_blueprint(
        create_linear_models_blueprint(
            lambda: pd.DataFrame(X, columns=["x1", "x2"]),
            tmp_path / "modles",
        )
    )
    client = app.test_client()
    assert client.post("/api/linear-models/configure", json={
        "model_type": "classification",
        "learning_rate": 0.1,
        "epochs": 100,
        "optimizer": "adam",
    }).status_code == 200
    dataset = client.post("/api/linear-models/dataset", json={
        "inputs": X.tolist(),
        "targets": y.tolist(),
        "feature_names": ["x1", "x2"],
        "target_names": ["class"],
    })
    assert dataset.status_code == 200
    trained = client.post("/api/linear-models/train", json={})
    assert trained.status_code == 200
    assert "confusion_matrix" in trained.json["metrics"]["classification"]
    exported = client.post("/api/linear-models/export", json={})
    model_id = exported.json["model_id"]
    prediction = client.post(
        f"/api/linear-models/models/{model_id}/predict",
        json={"x1": 0.5, "x2": 0.1},
    )
    assert prediction.status_code == 200
    assert len(prediction.json["probabilities"][0]) == 2
