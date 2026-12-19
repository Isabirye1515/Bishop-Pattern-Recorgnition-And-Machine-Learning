"""Portable save/load helpers for trained Bishop regression networks."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np

from bishop_neural_network import BishopNeuralNetwork
from preprocessing import StandardPreprocessor


ARTIFACT_VERSION = 2


def save_model_artifact(
    path: str | Path,
    model: BishopNeuralNetwork,
    preprocessor: StandardPreprocessor,
    target_name: str | list[str] | None = None,
    *,
    model_id: str | None = None,
    model_mode: str = "custom",
    test_data: tuple[np.ndarray, np.ndarray] | None = None,
) -> Path:
    """Save network parameters and preprocessing state in a non-pickle NPZ file."""
    if preprocessor.feature_means is None or preprocessor.feature_stds is None:
        raise RuntimeError("Preprocessor has not been fit.")
    if len(preprocessor.feature_names) != model.input_size:
        raise ValueError("Preprocessor features do not match model input size.")

    artifact_path = Path(path)
    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    target_names = (
        [target_name] if isinstance(target_name, str)
        else list(target_name) if target_name is not None
        else preprocessor.target_names
    )
    if len(target_names) != len(preprocessor.target_names):
        raise ValueError("Artifact target names do not match preprocessing state.")
    metadata = {
        "artifact_type": "bishop_neural_network",
        "version": ARTIFACT_VERSION,
        "input_size": model.input_size,
        "hidden_size": model.hidden_size,
        "output_size": model.output_size,
        "architecture": list(model.architecture),
        "activations": list(model.activation_names),
        "task_type": model.task_type,
        "loss": model.loss,
        "learning_rate": model.learning_rate,
        "regularization": model.regularization,
        "random_seed": model.random_seed,
        "model_id": model_id,
        "model_mode": model_mode,
        "target_names": target_names,
        "target_name": target_names[0] if len(target_names) == 1 else target_names,
        "feature_names": preprocessor.feature_names,
        "target_mean": np.asarray(preprocessor.target_mean).tolist(),
        "target_std": np.asarray(preprocessor.target_std).tolist(),
    }
    test_arrays = {}
    if test_data is not None:
        test_inputs = np.asarray(test_data[0], dtype=float)
        if (
            test_inputs.ndim != 2
            or test_inputs.shape[1] != model.input_size
            or test_inputs.shape[0] == 0
            or not np.isfinite(test_inputs).all()
        ):
            raise ValueError("Artifact test inputs have an invalid shape or values.")
        test_targets = model._prepare_targets(test_data[1], test_inputs.shape[0])
        if not np.isfinite(test_targets).all():
            raise ValueError("Artifact test targets contain non-finite values.")
        test_arrays = {
            "test_inputs": test_inputs,
            "test_targets": test_targets,
        }
        metadata["test_sample_count"] = int(test_inputs.shape[0])
    parameters = {}
    for index, (weights, biases) in enumerate(
        zip(model.weights, model.biases), start=1
    ):
        parameters[f"W{index}"] = weights
        parameters[f"b{index}"] = biases
    np.savez_compressed(
        artifact_path,
        metadata=np.asarray(json.dumps(metadata)),
        feature_means=preprocessor.feature_means,
        feature_stds=preprocessor.feature_stds,
        **parameters,
        **test_arrays,
    )
    return artifact_path


def load_model_artifact(
    path: str | Path,
) -> tuple[BishopNeuralNetwork, StandardPreprocessor, dict[str, Any]]:
    """Load a portable model artifact without enabling pickle deserialization."""
    with np.load(Path(path), allow_pickle=False) as artifact:
        metadata = json.loads(str(artifact["metadata"].item()))
        version = metadata.get("version")
        if version not in {1, ARTIFACT_VERSION}:
            raise ValueError(
                f"Unsupported model artifact version: {version!r}"
            )

        features = metadata["feature_names"]
        input_size = int(metadata["input_size"])
        if len(features) != input_size:
            raise ValueError("Artifact feature count does not match model input size.")

        if version == 1:
            model = BishopNeuralNetwork(
                input_size=input_size,
                hidden_size=int(metadata["hidden_size"]),
                learning_rate=float(metadata["learning_rate"]),
                regularization=float(metadata["regularization"]),
                random_seed=int(metadata["random_seed"]),
            )
        else:
            model = BishopNeuralNetwork(
                input_size=input_size,
                architecture=metadata["architecture"],
                activations=metadata["activations"],
                task_type=metadata["task_type"],
                loss=metadata["loss"],
                learning_rate=float(metadata["learning_rate"]),
                regularization=float(metadata["regularization"]),
                random_seed=int(metadata["random_seed"]),
            )
        for index, (weight, bias) in enumerate(
            zip(model.weights, model.biases), start=1
        ):
            for name, value in (
                (f"W{index}", artifact[f"W{index}"]),
                (f"b{index}", artifact[f"b{index}"]),
            ):
                if value.shape != (weight.shape if name.startswith("W") else bias.shape):
                    raise ValueError(f"Invalid shape for model parameter {name}.")
            model.weights[index - 1] = artifact[f"W{index}"].copy()
            model.biases[index - 1] = artifact[f"b{index}"].copy()

        target_names = (
            ["Price"] if version == 1 else metadata["target_names"]
        )
        preprocessor = StandardPreprocessor(features, target_names)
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
        target_mean = np.asarray(metadata["target_mean"], dtype=float)
        target_std = np.asarray(metadata["target_std"], dtype=float)
        if target_mean.size != len(target_names) or target_std.size != len(target_names):
            raise ValueError("Artifact target scaling does not match target names.")
        if len(target_names) == 1:
            preprocessor.target_mean = float(target_mean.reshape(-1)[0])
            preprocessor.target_std = float(target_std.reshape(-1)[0])
        else:
            preprocessor.target_mean = target_mean.reshape(-1)
            preprocessor.target_std = target_std.reshape(-1)
        if (
            not np.isfinite(np.asarray(preprocessor.target_mean)).all()
            or not np.isfinite(np.asarray(preprocessor.target_std)).all()
            or np.any(np.asarray(preprocessor.target_std) <= 0)
        ):
            raise ValueError("Invalid target scaling values in model artifact.")

    return model, preprocessor, metadata


def read_model_artifact_metadata(path: str | Path) -> dict[str, Any]:
    """Read JSON metadata without loading model weights."""
    with np.load(Path(path), allow_pickle=False) as artifact:
        metadata = json.loads(str(artifact["metadata"].item()))
    if metadata.get("version") not in {1, ARTIFACT_VERSION}:
        raise ValueError(
            f"Unsupported model artifact version: {metadata.get('version')!r}"
        )
    return metadata


def load_model_artifact_test_data(
    path: str | Path,
) -> tuple[np.ndarray, np.ndarray] | None:
    """Read a saved held-out test split without enabling pickle deserialization."""
    with np.load(Path(path), allow_pickle=False) as artifact:
        if "test_inputs" not in artifact or "test_targets" not in artifact:
            return None
        X = artifact["test_inputs"].copy()
        y = artifact["test_targets"].copy()
    if (
        X.ndim != 2
        or y.ndim != 2
        or X.shape[0] == 0
        or X.shape[0] != y.shape[0]
        or not np.isfinite(X).all()
        or not np.isfinite(y).all()
    ):
        raise ValueError("Saved artifact contains invalid test data.")
    return X, y
