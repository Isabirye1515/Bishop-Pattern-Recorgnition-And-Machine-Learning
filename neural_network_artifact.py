"""Portable save/load helpers for trained Bishop regression networks."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np

from bishop_neural_network import BishopNeuralNetwork
from preprocessing import StandardPreprocessor


ARTIFACT_VERSION = 1


def save_model_artifact(
    path: str | Path,
    model: BishopNeuralNetwork,
    preprocessor: StandardPreprocessor,
    target_name: str = "Price",
) -> Path:
    """Save network parameters and preprocessing state in a non-pickle NPZ file."""
    if preprocessor.feature_means is None or preprocessor.feature_stds is None:
        raise RuntimeError("Preprocessor has not been fit.")
    if len(preprocessor.feature_names) != model.input_size:
        raise ValueError("Preprocessor features do not match model input size.")

    artifact_path = Path(path)
    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    metadata = {
        "version": ARTIFACT_VERSION,
        "input_size": model.input_size,
        "hidden_size": model.hidden_size,
        "learning_rate": model.learning_rate,
        "regularization": model.regularization,
        "random_seed": model.random_seed,
        "target_name": target_name,
        "feature_names": preprocessor.feature_names,
        "target_mean": preprocessor.target_mean,
        "target_std": preprocessor.target_std,
    }
    np.savez_compressed(
        artifact_path,
        metadata=np.asarray(json.dumps(metadata)),
        W1=model.W1,
        b1=model.b1,
        W2=model.W2,
        b2=model.b2,
        feature_means=preprocessor.feature_means,
        feature_stds=preprocessor.feature_stds,
    )
    return artifact_path


def load_model_artifact(
    path: str | Path,
) -> tuple[BishopNeuralNetwork, StandardPreprocessor, dict[str, Any]]:
    """Load a portable model artifact without enabling pickle deserialization."""
    with np.load(Path(path), allow_pickle=False) as artifact:
        metadata = json.loads(str(artifact["metadata"].item()))
        if metadata.get("version") != ARTIFACT_VERSION:
            raise ValueError(
                f"Unsupported model artifact version: {metadata.get('version')!r}"
            )

        features = metadata["feature_names"]
        input_size = int(metadata["input_size"])
        if len(features) != input_size:
            raise ValueError("Artifact feature count does not match model input size.")

        model = BishopNeuralNetwork(
            input_size=input_size,
            hidden_size=int(metadata["hidden_size"]),
            learning_rate=float(metadata["learning_rate"]),
            regularization=float(metadata["regularization"]),
            random_seed=int(metadata["random_seed"]),
        )
        parameters = {
            "W1": artifact["W1"],
            "b1": artifact["b1"],
            "W2": artifact["W2"],
            "b2": artifact["b2"],
        }
        for name, value in parameters.items():
            if value.shape != getattr(model, name).shape:
                raise ValueError(f"Invalid shape for model parameter {name}.")
            setattr(model, name, value.copy())

        preprocessor = StandardPreprocessor(features)
        preprocessor.feature_means = artifact["feature_means"].copy()
        preprocessor.feature_stds = artifact["feature_stds"].copy()
        if (
            preprocessor.feature_means.shape != (input_size,)
            or preprocessor.feature_stds.shape != (input_size,)
            or not np.isfinite(preprocessor.feature_means).all()
            or not np.isfinite(preprocessor.feature_stds).all()
            or np.any(preprocessor.feature_stds <= 0)
        ):
            raise ValueError("Invalid feature scaling values in model artifact.")
        preprocessor.target_mean = float(metadata["target_mean"])
        preprocessor.target_std = float(metadata["target_std"])
        if (
            not np.isfinite(preprocessor.target_mean)
            or not np.isfinite(preprocessor.target_std)
            or preprocessor.target_std <= 0
        ):
            raise ValueError("Invalid target scaling values in model artifact.")

    return model, preprocessor, metadata
