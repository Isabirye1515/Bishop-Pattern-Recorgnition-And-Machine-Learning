"""Reproducible Bishop Chapter 5 Melbourne house-price experiment."""

from __future__ import annotations

import argparse
from pathlib import Path
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "neural-network"))

from bishop_neural_network import BishopNeuralNetwork
from hessian import analyze_hessian, numerical_hessian
from neural_network_artifact import save_model_artifact
from preprocessing import (
    DEFAULT_FEATURES,
    StandardPreprocessor,
    train_validation_test_split,
)


def regression_metrics(y_actual: np.ndarray, y_predicted: np.ndarray) -> dict[str, float]:
    residual = y_actual - y_predicted
    mse = float(np.mean(residual ** 2))
    mae = float(np.mean(np.abs(residual)))
    denominator = float(np.sum((y_actual - np.mean(y_actual)) ** 2))
    r2 = float(1.0 - np.sum(residual ** 2) / denominator) if denominator else 0.0
    return {"mse": mse, "rmse": float(np.sqrt(mse)), "mae": mae, "r2": r2}


def plot_training_loss(
    training: list[float], validation: list[float], output_dir: Path
) -> None:
    plt.figure(figsize=(8, 5))
    plt.plot(training, label="Training loss")
    plt.plot(validation, label="Validation loss")
    plt.xlabel("Epoch")
    plt.ylabel("Mean half sum-of-squares")
    plt.title("Bishop Chapter 5 Training and Validation Loss")
    plt.legend()
    plt.tight_layout()
    plt.savefig(output_dir / "training_loss.png", dpi=160)
    plt.close()


def plot_predictions(
    y_actual: np.ndarray, y_predicted: np.ndarray, residuals: np.ndarray,
    output_dir: Path
) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    axes[0].scatter(y_actual, y_predicted, alpha=0.35, s=12)
    minimum = min(float(np.min(y_actual)), float(np.min(y_predicted)))
    maximum = max(float(np.max(y_actual)), float(np.max(y_predicted)))
    axes[0].plot([minimum, maximum], [minimum, maximum], "r--", label="y=x")
    axes[0].set_xlabel("Actual price (AUD)")
    axes[0].set_ylabel("Predicted price (AUD)")
    axes[0].set_title("Predicted vs Actual")
    axes[0].legend()

    axes[1].scatter(y_predicted, residuals, alpha=0.35, s=12)
    axes[1].axhline(0.0, color="r", linestyle="--")
    axes[1].set_xlabel("Predicted price (AUD)")
    axes[1].set_ylabel("Residual (actual - predicted)")
    axes[1].set_title("Residual Plot")
    plt.tight_layout()
    plt.savefig(output_dir / "predictions_residuals.png", dpi=160)
    plt.close(fig)


def plot_architecture(input_count: int, hidden_count: int, output_dir: Path) -> None:
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.axis("off")
    ax.text(0.08, 0.5, f"{input_count} inputs", ha="center", va="center",
            bbox=dict(boxstyle="round", fc="#e3f2fd"))
    ax.annotate("", xy=(0.32, 0.5), xytext=(0.16, 0.5),
                arrowprops=dict(arrowstyle="->", lw=2))
    ax.text(0.42, 0.5, f"{hidden_count} tanh units", ha="center", va="center",
            bbox=dict(boxstyle="round", fc="#fff3e0"))
    ax.annotate("", xy=(0.66, 0.5), xytext=(0.52, 0.5),
                arrowprops=dict(arrowstyle="->", lw=2))
    ax.text(0.76, 0.5, "Linear output", ha="center", va="center",
            bbox=dict(boxstyle="round", fc="#e8f5e9"))
    ax.annotate("", xy=(0.92, 0.5), xytext=(0.82, 0.5),
                arrowprops=dict(arrowstyle="->", lw=2))
    ax.text(0.97, 0.5, "Price", ha="center", va="center")
    plt.title("Bishop Chapter 5 Network Architecture")
    plt.savefig(output_dir / "architecture.png", dpi=160, bbox_inches="tight")
    plt.close(fig)


def plot_regularization_comparison(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_validation: np.ndarray,
    y_validation: np.ndarray,
    args: argparse.Namespace,
    output_dir: Path,
) -> None:
    comparison: dict[str, list[float]] = {}
    for name, regularization in (
        ("No regularization", 0.0),
        ("Weight decay", args.regularization),
    ):
        model = BishopNeuralNetwork(
            input_size=X_train.shape[1],
            hidden_size=args.hidden,
            learning_rate=args.learning_rate,
            regularization=regularization,
            random_seed=args.seed,
            batch_size=args.batch_size,
        )
        model.fit(
            X_train,
            y_train,
            X_validation=X_validation,
            y_validation=y_validation,
            epochs=min(args.epochs, 100),
        )
        comparison[f"{name} training"] = model.training_loss
        comparison[f"{name} validation"] = model.validation_loss

    plt.figure(figsize=(8, 5))
    for label, values in comparison.items():
        plt.plot(values, label=label)
    plt.xlabel("Epoch")
    plt.ylabel("Mean half sum-of-squares")
    plt.title("Regularization Comparison")
    plt.legend()
    plt.tight_layout()
    plt.savefig(output_dir / "regularization_comparison.png", dpi=160)
    plt.close()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default=str(ROOT / "melb_data.csv"))
    parser.add_argument("--epochs", type=int, default=300)
    parser.add_argument("--hidden", type=int, default=16)
    parser.add_argument("--learning-rate", type=float, default=0.01)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--regularization", type=float, default=0.0001)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", default=str(ROOT / "experiments" / "output"))
    parser.add_argument("--model-path", help="Where to save the trained .npz model")
    args = parser.parse_args()

    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)
    frame = pd.read_csv(args.data).dropna(subset=["Price"]).copy()

    preprocessor = StandardPreprocessor(DEFAULT_FEATURES)
    rng = np.random.default_rng(args.seed)
    row_indices = rng.permutation(len(frame))
    train_end = int(0.70 * len(frame))
    validation_end = int(0.85 * len(frame))
    train_indices = row_indices[:train_end]
    validation_indices = row_indices[train_end:validation_end]
    test_indices = row_indices[validation_end:]

    train_frame = frame.iloc[train_indices]
    validation_frame = frame.iloc[validation_indices]
    test_frame = frame.iloc[test_indices]
    preprocessor.fit(train_frame)
    X_train = preprocessor.transform_features(train_frame)
    X_validation = preprocessor.transform_features(validation_frame)
    X_test = preprocessor.transform_features(test_frame)
    y_train = preprocessor.transform_target(train_frame["Price"]).reshape(-1)
    y_validation = preprocessor.transform_target(validation_frame["Price"]).reshape(-1)
    y_test = preprocessor.transform_target(test_frame["Price"]).reshape(-1)

    model = BishopNeuralNetwork(
        input_size=X_train.shape[1],
        hidden_size=args.hidden,
        learning_rate=args.learning_rate,
        regularization=args.regularization,
        random_seed=args.seed,
        batch_size=args.batch_size,
    )
    model.fit(
        X_train, y_train,
        X_validation=X_validation, y_validation=y_validation,
        epochs=args.epochs,
    )
    model_path = (
        Path(args.model_path)
        if args.model_path
        else output_dir / "melbourne_model.npz"
    )
    save_model_artifact(model_path, model, preprocessor)

    standardized_test_predictions = model.predict(X_test).reshape(-1)
    test_predictions = preprocessor.inverse_transform_target(
        standardized_test_predictions
    )
    test_actual = preprocessor.inverse_transform_target(y_test)
    metrics = regression_metrics(test_actual, test_predictions)
    residuals = test_actual - test_predictions

    plot_training_loss(model.training_loss, model.validation_loss, output_dir)
    plot_predictions(test_actual, test_predictions, residuals, output_dir)
    plot_architecture(len(DEFAULT_FEATURES), args.hidden, output_dir)
    plot_regularization_comparison(
        X_train,
        y_train,
        X_validation,
        y_validation,
        args,
        output_dir,
    )

    # A numerical Hessian on a small, deterministic subset keeps verification practical.
    hessian_limit = min(24, X_train.shape[0])
    hessian = numerical_hessian(
        model,
        X_train[:hessian_limit],
        y_train[:hessian_limit].reshape(-1, 1),
        epsilon=1e-4,
    )
    hessian_result = analyze_hessian(hessian)
    plt.figure(figsize=(8, 5))
    plt.plot(hessian_result.eigenvalues, "o-", markersize=3)
    plt.axhline(0.0, color="k", linestyle="--", linewidth=1)
    plt.xlabel("Eigenvalue index")
    plt.ylabel("Eigenvalue")
    plt.title("Numerical Hessian Eigenvalue Spectrum")
    plt.tight_layout()
    plt.savefig(output_dir / "hessian_spectrum.png", dpi=160)
    plt.close()

    print(pd.DataFrame([metrics]).to_string(index=False))
    print("Numerical Hessian symmetry error:", hessian_result.symmetry_error)
    print("Numerical Hessian condition number:", hessian_result.condition_number)
    print("Plots saved to:", output_dir)
    print("Saved prediction model to:", model_path)


if __name__ == "__main__":
    main()
