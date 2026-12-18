"""Flask API for training and testing saved linear models."""

from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Callable

import numpy as np
import pandas as pd
from flask import Blueprint, current_app, jsonify, request

from linear_models.artifact import (
    load_linear_artifact,
    load_linear_artifact_test_data,
    save_linear_artifact,
)
from linear_models.models import (
    LinearPreprocessor,
    LinearRegressionModel,
    LogisticRegressionModel,
    bayesian_linear_predictive,
)


def create_linear_models_blueprint(
    get_dataset: Callable[[], pd.DataFrame],
    models_directory: Path,
) -> Blueprint:
    blueprint = Blueprint("linear_models", __name__, url_prefix="/api/linear-models")
    state: dict = {"configuration": None, "dataset": None, "trained": None}

    def numeric_columns() -> list[str]:
        return get_dataset().select_dtypes(include=[np.number]).columns.tolist()

    def artifact_path(model_id: str) -> Path | None:
        if not re.fullmatch(r"lin-[A-Za-z0-9_-]{1,60}", model_id):
            return None
        try:
            path = (models_directory / f"{model_id}.npz").resolve(strict=True)
        except FileNotFoundError:
            return None
        return path if path.parent == models_directory.resolve() and path.is_file() else None

    @blueprint.get("/features")
    def features_api():
        frame = get_dataset()
        columns = numeric_columns()
        default_target = "Price" if "Price" in columns else (columns[-1] if columns else "")
        default_features = [
            name for name in columns
            if name != default_target
        ][:5]
        targets = request.args.getlist("targets")
        targets = [name for name in targets if name in columns]
        if targets:
            target_values = frame[targets].apply(pd.to_numeric, errors="coerce")
            valid = target_values.replace([np.inf, -np.inf], np.nan).notna().all(axis=1)
            usable_rows = int(valid.sum())
        else:
            usable_rows = len(frame)
        return jsonify({
            "features": columns,
            "targets": columns,
            "default_features": default_features,
            "default_targets": [default_target] if default_target else [],
            "total_rows": int(len(frame)),
            "usable_rows": int(usable_rows),
            "max_train_rows": max(0, int(usable_rows) - 2),
        })

    @blueprint.post("/configure")
    def configure_api():
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload, dict):
            return jsonify({"error": "Configuration must be a JSON object."}), 400
        model_type = payload.get("model_type", "regression")
        if not isinstance(model_type, str) or model_type not in {"regression", "classification"}:
            return jsonify({"error": "model_type must be regression or classification."}), 400
        try:
            ridge = float(payload.get("ridge", 0.0))
            degree = int(payload.get("polynomial_degree", 1))
            learning_rate = float(payload.get("learning_rate", 0.03))
            epochs = int(payload.get("epochs", 300))
            solver = payload.get("solver", "least_squares")
            optimizer = payload.get("optimizer", "batch")
            seed = int(payload.get("seed", 42))
            bayesian = bool(payload.get("bayesian", False))
            noise_precision = payload.get("noise_precision")
            if noise_precision is not None:
                noise_precision = float(noise_precision)
                if noise_precision <= 0 or not np.isfinite(noise_precision):
                    raise ValueError("noise_precision must be finite and positive.")
            if ridge < 0 or not np.isfinite(ridge):
                raise ValueError("ridge must be finite and non-negative.")
            if not 1 <= degree <= 8:
                raise ValueError("polynomial_degree must be between 1 and 8.")
            if not 0 < learning_rate <= 1:
                raise ValueError("learning_rate must be in (0, 1].")
            if not 1 <= epochs <= 10000:
                raise ValueError("epochs must be between 1 and 10000.")
            if not isinstance(solver, str):
                raise ValueError("solver must be a string.")
            if not isinstance(optimizer, str):
                raise ValueError("optimizer must be a string.")
            if model_type == "regression" and solver not in {"least_squares", "gradient_descent"}:
                raise ValueError("Unsupported regression solver.")
            if optimizer not in {"batch", "sgd", "mini_batch", "momentum", "adam"}:
                raise ValueError("Unsupported optimizer.")
        except (TypeError, ValueError, OverflowError) as error:
            return jsonify({"error": str(error)}), 400
        configuration = {
            "model_type": model_type,
            "ridge": ridge,
            "polynomial_degree": degree,
            "learning_rate": learning_rate,
            "epochs": epochs,
            "solver": solver,
            "optimizer": optimizer,
            "seed": seed,
            "bayesian": bayesian,
            "noise_precision": noise_precision,
        }
        state["configuration"] = configuration
        state["dataset"] = None
        state["trained"] = None
        return jsonify(configuration)

    @blueprint.post("/dataset")
    def dataset_api():
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload, dict):
            return jsonify({"error": "Dataset must be a JSON object."}), 400
        configuration = state["configuration"]
        if configuration is None:
            return jsonify({"error": "Configure a model before loading data."}), 400
        try:
            X = np.asarray(payload["inputs"], dtype=float)
            y = np.asarray(payload["targets"])
            if X.ndim != 2 or X.shape[0] < 3 or not np.isfinite(X).all():
                raise ValueError("inputs must be finite with shape (N, D), N at least 3.")
            if y.ndim == 1:
                y = y.reshape(-1, 1)
            if y.ndim != 2 or y.shape[0] != X.shape[0]:
                raise ValueError("targets must have one row per input.")
            if configuration["model_type"] == "regression":
                y = np.asarray(y, dtype=float)
                if not np.isfinite(y).all():
                    raise ValueError("Regression targets must be finite numeric values.")
            else:
                if y.shape[1] != 1:
                    raise ValueError("Classification currently supports one target column.")
                labels = y.reshape(-1)
                if labels.dtype.kind not in "biufSU":
                    if not all(isinstance(value, (str, int, float, bool)) for value in labels):
                        raise ValueError("Class labels must be strings or finite numbers.")
                    labels = labels.astype(str)
                if labels.dtype.kind in "f" and not np.isfinite(labels).all():
                    raise ValueError("Numeric class labels must be finite.")
                y = labels.reshape(-1, 1)
            feature_names = payload.get("feature_names") or [
                f"feature_{index + 1}" for index in range(X.shape[1])
            ]
            target_names = payload.get("target_names") or [
                f"target_{index + 1}" for index in range(y.shape[1])
            ]
            if not isinstance(feature_names, list) or not isinstance(target_names, list):
                raise ValueError("Feature and target names must be lists.")
            if len(feature_names) != X.shape[1] or len(target_names) != y.shape[1]:
                raise ValueError("Column names must match the input and target widths.")
            if (
                any(not isinstance(name, str) or not name for name in feature_names)
                or any(not isinstance(name, str) or not name for name in target_names)
            ):
                raise ValueError("Feature and target names must be non-empty strings.")
            split_seed = int(payload.get("seed", configuration["seed"]))
            requested_train_rows = payload.get("train_rows")
            pre_split_indices = None
            if requested_train_rows is not None:
                if (
                    isinstance(requested_train_rows, bool)
                    or not isinstance(requested_train_rows, int)
                    or not 1 <= requested_train_rows <= X.shape[0] - 2
                ):
                    raise ValueError(
                        f"train_rows must be from 1 to {X.shape[0] - 2}."
                    )
                shuffled = np.random.default_rng(split_seed).permutation(X.shape[0])
                remaining = shuffled[requested_train_rows:]
                validation_count = (len(remaining) + 1) // 2
                pre_split_indices = (
                    shuffled[:requested_train_rows],
                    remaining[:validation_count],
                    remaining[validation_count:],
                )
        except (KeyError, TypeError, ValueError) as error:
            return jsonify({"error": f"Invalid dataset: {error}"}), 400
        state["dataset"] = {
            "X": X,
            "y": y,
            "feature_names": list(feature_names),
            "target_names": list(target_names),
            "source": payload.get("source", "provided"),
            "original_rows": list(range(1, X.shape[0] + 1)),
            "pre_split_indices": pre_split_indices,
        }
        state["trained"] = None
        return jsonify({
            "samples": int(X.shape[0]),
            "input_shape": list(X.shape),
            "target_shape": list(y.shape),
            "feature_names": list(feature_names),
            "target_names": list(target_names),
            "training_rows": (
                len(pre_split_indices[0]) if pre_split_indices is not None else None
            ),
        })

    @blueprint.post("/dataset/from-csv")
    def dataset_from_csv_api():
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload, dict):
            return jsonify({"error": "Dataset options must be a JSON object."}), 400
        configuration = state["configuration"]
        if configuration is None:
            return jsonify({"error": "Configure a model before loading data."}), 400
        features, targets = payload.get("features"), payload.get("targets")
        columns = numeric_columns()
        if not isinstance(features, list) or not features or not isinstance(targets, list) or not targets:
            return jsonify({"error": "Select at least one feature and one target."}), 400
        if any(not isinstance(name, str) or name not in columns for name in features + targets):
            return jsonify({"error": "Only numeric columns in the Melbourne CSV can be selected."}), 400
        if len(set(features)) != len(features) or len(set(targets)) != len(targets):
            return jsonify({"error": "Feature and target selections cannot contain duplicates."}), 400
        if set(features).intersection(targets):
            return jsonify({"error": "A column cannot be both an input and a target."}), 400
        frame = get_dataset()
        valid = frame[targets].apply(pd.to_numeric, errors="coerce")
        valid = valid.replace([np.inf, -np.inf], np.nan).notna().all(axis=1)
        frame = frame.loc[valid].copy()
        if len(frame) < 3:
            return jsonify({"error": "At least three rows with valid target values are required."}), 400
        try:
            train_rows = payload["train_rows"]
            if (
                isinstance(train_rows, bool)
                or not isinstance(train_rows, int)
                or not 1 <= train_rows <= len(frame) - 2
            ):
                raise ValueError(
                    f"train_rows must be from 1 to {len(frame) - 2}; "
                    "reserve at least one row each for validation and test."
                )
            X = frame[features].apply(pd.to_numeric, errors="coerce").to_numpy(dtype=float)
            if configuration["model_type"] == "classification":
                if len(targets) != 1:
                    raise ValueError("Classification currently requires exactly one target column.")
                raw_values = frame[targets[0]].to_numpy()
                unique = np.unique(raw_values)
                if len(unique) > 20:
                    bins = payload.get("target_bins")
                    if bins is None:
                        raise ValueError(
                            "This target is continuous. Set target_bins explicitly to create classes."
                        )
                    bins = int(bins)
                    if not 2 <= bins <= 20:
                        raise ValueError("target_bins must be between 2 and 20.")
                    strategy = payload.get("binning", "quantile")
                    if strategy == "equal_width":
                        _, edges = pd.cut(
                            raw_values.astype(float), bins=bins, labels=False,
                            retbins=True, duplicates="drop",
                        )
                        y = np.digitize(raw_values.astype(float), edges[1:-1]).reshape(-1, 1)
                    elif strategy == "quantile":
                        y = np.asarray(pd.qcut(
                            raw_values.astype(float), q=bins, labels=False,
                            duplicates="drop",
                        ), dtype=float).reshape(-1, 1)
                    else:
                        raise ValueError("binning must be quantile or equal_width.")
                else:
                    y = raw_values.reshape(-1, 1)
            else:
                y = frame[targets].apply(pd.to_numeric, errors="coerce").to_numpy(dtype=float)
                if not np.isfinite(y).all():
                    raise ValueError("Selected regression targets must be finite numeric values.")
            if len(features) == 0 or not len(targets):
                raise ValueError("Select input and target columns.")
            if configuration["model_type"] == "classification" and len(targets) != 1:
                raise ValueError("Classification currently requires exactly one target column.")
            seed = int(payload.get("seed", configuration["seed"]))
        except (TypeError, ValueError, OverflowError) as error:
            return jsonify({"error": str(error)}), 400
        rng = np.random.default_rng(seed)
        shuffled = rng.permutation(len(frame))
        train_idx = shuffled[:train_rows]
        remainder = shuffled[train_rows:]
        validation_count = (len(remainder) + 1) // 2
        validation_idx, test_idx = remainder[:validation_count], remainder[validation_count:]
        state["dataset"] = {
            "X": X,
            "y": y,
            "feature_names": list(features),
            "target_names": list(targets),
            "source": "melbourne_csv",
            "original_rows": [int(index) + 1 for index in frame.index],
            "pre_split_indices": (train_idx, validation_idx, test_idx),
            "class_binning": payload.get("binning") if configuration["model_type"] == "classification" else None,
        }
        state["trained"] = None
        return jsonify({
            "samples": len(frame),
            "training_rows": len(train_idx),
            "validation_rows": len(validation_idx),
            "test_rows": len(test_idx),
            "feature_names": features,
            "target_names": targets,
            "input_shape": [len(frame), len(features)],
            "target_shape": list(y.shape),
        })

    @blueprint.post("/train")
    def train_api():
        configuration, dataset = state["configuration"], state["dataset"]
        if configuration is None or dataset is None:
            return jsonify({"error": "Configure the model and load a dataset first."}), 400
        X, y = dataset["X"], dataset["y"]
        if dataset.get("pre_split_indices") is not None:
            train_idx, validation_idx, test_idx = dataset["pre_split_indices"]
        else:
            rng = np.random.default_rng(configuration["seed"])
            indices = rng.permutation(len(X))
            train_end = max(1, int(0.7 * len(X)))
            validation_end = max(train_end + 1, int(0.85 * len(X)))
            if validation_end >= len(X):
                return jsonify({"error": "At least three dataset rows are required."}), 400
            train_idx, validation_idx, test_idx = (
                indices[:train_end], indices[train_end:validation_end], indices[validation_end:]
            )
        try:
            preprocessor = LinearPreprocessor(
                dataset["feature_names"],
                dataset["target_names"],
                configuration["polynomial_degree"],
            )
            if configuration["model_type"] == "regression":
                preprocessor.fit(X[train_idx], y[train_idx])
                train_y = preprocessor.transform_targets(y[train_idx])
                validation_y = preprocessor.transform_targets(y[validation_idx])
                test_y = preprocessor.transform_targets(y[test_idx])
                model = LinearRegressionModel(configuration["ridge"])
                model.fit(
                    preprocessor.transform_features(X[train_idx]),
                    train_y,
                    solver=configuration["solver"],
                    learning_rate=configuration["learning_rate"],
                    epochs=configuration["epochs"],
                    optimizer=configuration["optimizer"],
                    validation_data=(
                        preprocessor.transform_features(X[validation_idx]), validation_y
                    ),
                    seed=configuration["seed"],
                )
                predictions_scaled = model.predict(preprocessor.transform_features(X[test_idx]))
                predictions = preprocessor.inverse_targets(predictions_scaled)
                if predictions.ndim == 1:
                    predictions = predictions.reshape(-1, 1)
                actual = y[test_idx]
                if actual.ndim == 1:
                    actual = actual.reshape(-1, 1)
                metrics = {}
                for j, name in enumerate(dataset["target_names"]):
                    actual_target = actual[:, j]
                    residual = predictions[:, j] - actual_target
                    denominator = np.sum((actual_target - actual_target.mean()) ** 2)
                    mse = float(np.mean(residual**2))
                    metrics[name] = {
                        "mse": mse,
                        "rmse": float(np.sqrt(mse)),
                        "mae": float(np.mean(np.abs(residual))),
                        "r2": (
                            float(1 - np.sum(residual**2) / denominator)
                            if denominator > 0 else 0.0
                        ),
                    }
                if configuration["bayesian"]:
                    posterior = bayesian_linear_predictive(
                        preprocessor.transform_features(X[train_idx]),
                        train_y,
                        preprocessor.transform_features(X[test_idx]),
                        prior_precision=max(configuration["ridge"], 1e-6),
                        noise_precision=configuration["noise_precision"],
                    )
                    predictive_mean = preprocessor.inverse_targets(posterior["mean"])
                    if predictive_mean.ndim == 1:
                        predictive_mean = predictive_mean.reshape(-1, 1)
                    predictive_std = (
                        np.sqrt(posterior["variance"]) * preprocessor.target_scale
                    )
                else:
                    predictive_mean = predictions
                    predictive_std = None
            else:
                preprocessor.fit(X[train_idx], np.zeros((len(train_idx), 1)))
                X_train = preprocessor.transform_features(X[train_idx])
                X_validation = preprocessor.transform_features(X[validation_idx])
                X_test = preprocessor.transform_features(X[test_idx])
                model = LogisticRegressionModel(configuration["ridge"])
                model.fit(
                    X_train,
                    y[train_idx],
                    learning_rate=configuration["learning_rate"],
                    epochs=configuration["epochs"],
                    optimizer=configuration["optimizer"],
                    validation_data=(X_validation, y[validation_idx]),
                    seed=configuration["seed"],
                )
                predictions = model.predict(X_test).reshape(-1, 1)
                actual = y[test_idx].reshape(-1, 1)
                probabilities = model.predict_proba(X_test)
                metrics = {"classification": model.evaluate(X_test, y[test_idx])}
                predictive_mean = probabilities
                predictive_std = None
                predictions_scaled = predictions
                test_y = y[test_idx]
                raw_training = np.where(
                    np.isfinite(dataset["X"][train_idx]),
                    dataset["X"][train_idx],
                    preprocessor.imputation_values,
                )
                projected_features = np.where(
                    np.isfinite(dataset["X"][test_idx, :2]),
                    dataset["X"][test_idx, :2],
                    preprocessor.imputation_values[:2],
                )
                predicted_labels = model.predict(X_test)
                classification_samples = [
                    {
                        "x": float(projected_features[i, 0]),
                        "y": float(projected_features[i, 1]) if projected_features.shape[1] > 1 else 0.0,
                        "actual": str(np.asarray(y[test_idx]).reshape(-1)[i]),
                        "predicted": str(predicted_labels[i]),
                    }
                    for i in range(len(test_idx))
                ]
                mean_input = np.mean(raw_training, axis=0)
                lower = np.min(raw_training[:, :2], axis=0)
                upper = np.max(raw_training[:, :2], axis=0)
                axis_x = np.linspace(lower[0], upper[0], 24)
                axis_y = (
                    np.linspace(lower[1], upper[1], 24)
                    if raw_training.shape[1] > 1 else np.asarray([0.0])
                )
                mesh = np.array([
                    [
                        float(x) if j == 0 else
                        float(y_value) if j == 1 else
                        float(mean_input[j])
                        for j in range(raw_training.shape[1])
                    ]
                    for y_value in axis_y
                    for x in axis_x
                ])
                grid_probabilities = model.predict_proba(
                    preprocessor.transform_features(mesh)
                )
                grid_predictions = np.argmax(grid_probabilities, axis=1)
                decision_grid = [
                    {
                        "x": float(mesh[i, 0]),
                        "y": float(mesh[i, 1]) if mesh.shape[1] > 1 else 0.0,
                        "class_index": int(grid_predictions[i]),
                        "probability": float(np.max(grid_probabilities[i])),
                    }
                    for i in range(len(mesh))
                ]
            if configuration["model_type"] == "regression":
                classification_samples = []
                decision_grid = []
            state["trained"] = {
                "model_id": None,
                "model": model,
                "preprocessor": preprocessor,
                "configuration": configuration.copy(),
                "dataset": dataset,
                "train_indices": train_idx,
                "validation_indices": validation_idx,
                "test_indices": test_idx,
                "predictions": predictions,
                "actual": actual,
                "metrics": metrics,
                "predictive_mean": predictive_mean,
                "predictive_std": predictive_std,
                "scaled_test_y": test_y,
                "classification_samples": classification_samples,
                "decision_grid": decision_grid,
            }
        except (TypeError, ValueError, np.linalg.LinAlgError) as error:
            return jsonify({"error": str(error)}), 400
        result = state["trained"]
        return jsonify({
            "model_type": configuration["model_type"],
            "feature_names": dataset["feature_names"],
            "target_names": dataset["target_names"],
            "training_rows": int(len(train_idx)),
            "validation_rows": int(len(validation_idx)),
            "test_rows": int(len(test_idx)),
            "training_loss": model.training_loss,
            "validation_loss": model.validation_loss,
            "metrics": metrics,
            "predictions": np.asarray(predictions).tolist(),
            "actual": np.asarray(actual).tolist(),
            "predictive_mean": np.asarray(predictive_mean).tolist(),
            "predictive_std": (
                None if predictive_std is None else np.asarray(predictive_std).tolist()
            ),
            "classification_classes": (
                [str(value) for value in model.classes.tolist()]
                if isinstance(model, LogisticRegressionModel) else []
            ),
            "classification_samples": result["classification_samples"],
            "decision_grid": result["decision_grid"],
            "weights": model.weights.tolist(),
            "bias": model.weights[0].tolist(),
            "shapes": {
                "train_inputs": [len(train_idx), len(dataset["feature_names"])],
                "validation_inputs": [len(validation_idx), len(dataset["feature_names"])],
                "test_inputs": [len(test_idx), len(dataset["feature_names"])],
            },
        })

    @blueprint.post("/step-trace")
    def step_trace_api():
        result = state["trained"]
        if result is None:
            return jsonify({"error": "Train a linear model first."}), 400
        model, preprocessor, dataset = result["model"], result["preprocessor"], result["dataset"]
        train_idx = result["train_indices"]
        test_idx = result["test_indices"]
        sample = int((request.get_json(silent=True) or {}).get("sample_index", 0))
        if not 0 <= sample < len(test_idx):
            return jsonify({"error": "sample_index is outside the held-out test set."}), 400
        if isinstance(model, LinearRegressionModel):
            X = preprocessor.transform_features(dataset["X"][test_idx[sample:sample + 1]])
            target = preprocessor.transform_targets(dataset["y"][test_idx[sample:sample + 1]])
            prediction = model.predict(X)
            residual = prediction - target
            gradient = X.T @ residual
            return jsonify({
                "prediction": prediction.tolist(),
                "actual": target.tolist(),
                "residual": residual.tolist(),
                "gradient": gradient.tolist(),
                "loss": float(0.5 * np.mean(residual**2)),
                "weights": model.weights.tolist(),
                "jacobian": X.tolist(),
                "hessian": (X.T @ X / max(1, len(train_idx))).tolist(),
            })
        X = preprocessor.transform_features(dataset["X"][test_idx[sample:sample + 1]])
        probabilities = model.predict_proba(X)
        labels = model._labels(dataset["y"][test_idx[sample:sample + 1]])
        one_hot = (
            np.eye(model.weights.shape[1])[labels]
            if len(model.classes) > 2
            else labels.reshape(-1, 1)
        )
        design = np.column_stack((np.ones(X.shape[0]), X))
        gradient = design.T @ (probabilities[:, 1:2] - one_hot) if len(model.classes) == 2 else design.T @ (probabilities - one_hot)
        return jsonify({
            "probabilities": probabilities.tolist(),
            "predicted_class": model.predict(X).tolist(),
            "actual_class": dataset["y"][test_idx[sample:sample + 1]].tolist(),
            "gradient": gradient.tolist(),
            "cross_entropy": model.loss(X, dataset["y"][test_idx[sample:sample + 1]]),
            "weights": model.weights.tolist(),
        })

    @blueprint.post("/evaluate")
    def evaluate_api():
        result = state["trained"]
        if result is None:
            return jsonify({"error": "Train a linear model first."}), 400
        payload = request.get_json(silent=True) or {}
        metrics = result["metrics"]
        predictions = result["predictions"]
        if isinstance(result["model"], LogisticRegressionModel):
            try:
                threshold = float(payload.get("threshold", 0.5))
                X_test = result["preprocessor"].transform_features(
                    result["dataset"]["X"][result["test_indices"]]
                )
                y_test = result["dataset"]["y"][result["test_indices"]]
                predictions = result["model"].predict(
                    X_test, threshold=threshold
                ).reshape(-1, 1)
                metrics = {
                    "classification": result["model"].evaluate(
                        X_test,
                        y_test,
                        threshold=threshold,
                    )
                }
            except (TypeError, ValueError) as error:
                return jsonify({"error": str(error)}), 400
        return jsonify({
            "metrics": metrics,
            "observations": int(len(result["test_indices"])),
            "predictions": np.asarray(predictions).tolist(),
            "actual": np.asarray(result["actual"]).tolist(),
            "target_names": result["dataset"]["target_names"],
        })

    @blueprint.post("/export")
    def export_api():
        result = state["trained"]
        if result is None:
            return jsonify({"error": "Train a linear model before exporting."}), 400
        model_id = f"lin-{uuid.uuid4().hex[:12]}"
        path = models_directory / f"{model_id}.npz"
        test_idx = result["test_indices"]
        dataset = result["dataset"]
        test_inputs = np.asarray(dataset["X"][test_idx], dtype=float)
        test_inputs = np.where(
            np.isfinite(test_inputs),
            test_inputs,
            result["preprocessor"].imputation_values,
        )
        save_linear_artifact(
            path,
            result["model"],
            result["preprocessor"],
            model_id=model_id,
            test_inputs=test_inputs,
            test_targets=dataset["y"][test_idx],
            metadata=result["configuration"],
        )
        result["model_id"] = model_id
        return jsonify({"model_id": model_id, "path": f"modles/{model_id}.npz"})

    @blueprint.get("/models")
    def list_models_api():
        if not models_directory.exists():
            return jsonify({"models": []})
        models = []
        for path in sorted(models_directory.glob("lin-*.npz")):
            try:
                _, preprocessor, metadata = load_linear_artifact(path)
            except (ValueError, KeyError, OSError) as error:
                current_app.logger.exception("Could not read saved linear model %s.", path.name)
                return jsonify({"error": f"Saved artifact {path.name} could not be read: {error}"}), 500
            models.append({
                "model_id": path.stem,
                "model_type": metadata["model_type"],
                "feature_names": preprocessor.feature_names,
                "target_names": preprocessor.target_names,
                "polynomial_degree": preprocessor.degree,
                "classes": metadata.get("classes", []),
            })
        return jsonify({"models": models})

    @blueprint.get("/models/<model_id>")
    def model_details_api(model_id: str):
        path = artifact_path(model_id)
        if path is None:
            return jsonify({"error": "Saved linear model was not found."}), 404
        _, preprocessor, metadata = load_linear_artifact(path)
        test_X, test_y = load_linear_artifact_test_data(path)
        return jsonify({
            "model_id": model_id,
            "model_type": metadata["model_type"],
            "feature_names": preprocessor.feature_names,
            "target_names": preprocessor.target_names,
            "polynomial_degree": preprocessor.degree,
            "test_samples": len(test_X),
            "classes": metadata.get("classes", []),
        })

    @blueprint.get("/models/<model_id>/test-rows")
    def model_test_rows_api(model_id: str):
        path = artifact_path(model_id)
        if path is None:
            return jsonify({"error": "Saved linear model was not found."}), 404
        _, preprocessor, metadata = load_linear_artifact(path)
        X, y = load_linear_artifact_test_data(path)
        rows = []
        for i in range(len(X)):
            targets = np.asarray(y[i]).reshape(-1)
            rows.append({
                "row_number": i + 1,
                "feature_values": dict(zip(preprocessor.feature_names, X[i].tolist())),
                "actual_targets": dict(zip(preprocessor.target_names, targets.tolist())),
            })
        return jsonify({
            "model_id": model_id,
            "model_type": metadata["model_type"],
            "feature_names": preprocessor.feature_names,
            "target_names": preprocessor.target_names,
            "rows": rows,
        })

    @blueprint.post("/models/<model_id>/predict")
    def predict_saved_model_api(model_id: str):
        path = artifact_path(model_id)
        if path is None:
            return jsonify({"error": "Saved linear model was not found."}), 404
        payload = request.get_json(silent=True) or {}
        model, preprocessor, metadata = load_linear_artifact(path)
        try:
            threshold = float(payload.get("threshold", 0.5))
            raw = payload.get("inputs")
            if raw is None:
                missing = [name for name in preprocessor.feature_names if name not in payload]
                if missing:
                    raise ValueError(f"Missing input features: {missing}")
                raw = [[payload[name] for name in preprocessor.feature_names]]
            X = preprocessor.transform_features(np.asarray(raw, dtype=float))
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400
        if metadata["model_type"] == "regression":
            scaled = model.predict(X)
            prediction = preprocessor.inverse_targets(scaled)
            return jsonify({
                "model_id": model_id,
                "prediction": prediction.tolist(),
                "predictions": prediction.tolist(),
                "target_names": preprocessor.target_names,
                "feature_names": preprocessor.feature_names,
            })
        if (
            len(model.classes) == 2
            and (not np.isfinite(threshold) or not 0 <= threshold <= 1)
        ):
            return jsonify({"error": "Binary decision threshold must be between 0 and 1."}), 400
        probabilities = model.predict_proba(X)
        return jsonify({
            "model_id": model_id,
            "predictions": model.predict(X, threshold=threshold).tolist(),
            "probabilities": probabilities.tolist(),
            "classes": model.classes.tolist(),
            "decision_threshold": threshold if len(model.classes) == 2 else None,
            "target_names": preprocessor.target_names,
            "feature_names": preprocessor.feature_names,
        })

    @blueprint.post("/models/<model_id>/evaluate")
    def evaluate_saved_model_api(model_id: str):
        path = artifact_path(model_id)
        if path is None:
            return jsonify({"error": "Saved linear model was not found."}), 404
        model, preprocessor, metadata = load_linear_artifact(path)
        X_raw, y_raw = load_linear_artifact_test_data(path)
        X = preprocessor.transform_features(X_raw)
        if metadata["model_type"] == "regression":
            scaled_predictions = model.predict(X)
            predictions = preprocessor.inverse_targets(scaled_predictions)
            if predictions.ndim == 1:
                predictions = predictions.reshape(-1, 1)
            metrics = {}
            for j, name in enumerate(preprocessor.target_names):
                actual_target = y_raw[:, j] if y_raw.ndim > 1 else y_raw
                residual = predictions[:, j] - actual_target
                denominator = np.sum((actual_target - actual_target.mean()) ** 2)
                mse = float(np.mean(residual**2))
                metrics[name] = {
                    "mse": mse,
                    "rmse": float(np.sqrt(mse)),
                    "mae": float(np.mean(np.abs(residual))),
                    "r2": (
                        float(1 - np.sum(residual**2) / denominator)
                        if denominator > 0 else 0.0
                    ),
                }
            actual = y_raw.tolist()
        else:
            try:
                threshold = float((request.get_json(silent=True) or {}).get("threshold", 0.5))
                predictions = model.predict(X, threshold=threshold).tolist()
                metrics = model.evaluate(X, y_raw, threshold=threshold)
            except (TypeError, ValueError) as error:
                return jsonify({"error": str(error)}), 400
            actual = y_raw.tolist()
        return jsonify({
            "model_id": model_id,
            "model_type": metadata["model_type"],
            "metrics": metrics,
            "observations": len(X),
            "predictions": np.asarray(predictions).tolist(),
            "actual": actual,
            "target_names": preprocessor.target_names,
        })

    return blueprint
