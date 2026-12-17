"""Versioned, non-pickle artifacts for linear models."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np

from linear_models.models import LinearPreprocessor, LinearRegressionModel, LogisticRegressionModel


ARTIFACT_VERSION = 1


def save_linear_artifact(
    path: str | Path,
    model: LinearRegressionModel | LogisticRegressionModel,
    preprocessor: LinearPreprocessor,
    *,
    model_id: str,
    test_inputs: np.ndarray,
    test_targets: np.ndarray,
    metadata: dict[str, Any] | None = None,
) -> Path:
    if model.weights is None:
        raise RuntimeError("Cannot export a model before training.")
    if (
        preprocessor.feature_mean is None
        or preprocessor.feature_scale is None
        or preprocessor.target_mean is None
        or preprocessor.target_scale is None
        or preprocessor.imputation_values is None
    ):
        raise RuntimeError("Cannot export an unfitted preprocessor.")
    X_test = np.asarray(test_inputs, dtype=float)
    y_test = np.asarray(test_targets)
    if X_test.ndim != 2 or X_test.shape[1] != len(preprocessor.feature_names):
        raise ValueError("Held-out features do not match the preprocessor.")
    if y_test.shape[0] != X_test.shape[0]:
        raise ValueError("Held-out targets and features must have the same row count.")
    data = {
        "version": ARTIFACT_VERSION,
        "model_id": model_id,
        "model_type": model.model_type,
        "feature_names": preprocessor.feature_names,
        "target_names": preprocessor.target_names,
        "polynomial_degree": preprocessor.degree,
        "ridge": model.ridge,
        "training_configuration": metadata or {},
    }
    if isinstance(model, LogisticRegressionModel):
        data["classes"] = model.classes.tolist()
    artifact_path = Path(path)
    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        artifact_path,
        metadata=np.asarray(json.dumps(data)),
        weights=model.weights,
        feature_mean=preprocessor.feature_mean,
        feature_scale=preprocessor.feature_scale,
        target_mean=preprocessor.target_mean,
        target_scale=preprocessor.target_scale,
        imputation_values=preprocessor.imputation_values,
        test_inputs=X_test,
        test_targets=y_test,
    )
    return artifact_path


def load_linear_artifact(
    path: str | Path,
) -> tuple[LinearRegressionModel | LogisticRegressionModel, LinearPreprocessor, dict[str, Any]]:
    with np.load(Path(path), allow_pickle=False) as artifact:
        metadata = json.loads(str(artifact["metadata"].item()))
        if metadata.get("version") != ARTIFACT_VERSION:
            raise ValueError(f"Unsupported linear model artifact version: {metadata.get('version')!r}.")
        kind = metadata["model_type"]
        model = (
            LinearRegressionModel(ridge=float(metadata["ridge"]))
            if kind == "regression"
            else LogisticRegressionModel(ridge=float(metadata["ridge"]))
            if kind == "classification"
            else None
        )
        if model is None:
            raise ValueError(f"Unsupported linear model type: {kind!r}.")
        model.weights = artifact["weights"].copy()
        preprocessor = LinearPreprocessor(
            feature_names=list(metadata["feature_names"]),
            target_names=list(metadata["target_names"]),
            degree=int(metadata["polynomial_degree"]),
            feature_mean=artifact["feature_mean"].copy(),
            feature_scale=artifact["feature_scale"].copy(),
            target_mean=artifact["target_mean"].copy(),
            target_scale=artifact["target_scale"].copy(),
            imputation_values=artifact["imputation_values"].copy(),
        )
        if isinstance(model, LogisticRegressionModel):
            model.classes = np.asarray(metadata["classes"])
    if (
        model.weights.ndim != 2
        or model.weights.shape[0] != len(preprocessor.feature_names) * preprocessor.degree + 1
        or not np.isfinite(model.weights).all()
    ):
        raise ValueError("Invalid weight matrix in linear model artifact.")
    return model, preprocessor, metadata


def load_linear_artifact_test_data(path: str | Path) -> tuple[np.ndarray, np.ndarray]:
    with np.load(Path(path), allow_pickle=False) as artifact:
        X = artifact["test_inputs"].copy()
        y = artifact["test_targets"].copy()
    if X.ndim != 2 or y.shape[0] != X.shape[0] or X.shape[0] == 0:
        raise ValueError("Invalid held-out test data in linear model artifact.")
    return X, y
