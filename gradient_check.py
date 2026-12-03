"""Numerical gradient checking for BishopNeuralNetwork."""

from __future__ import annotations

import numpy as np

from bishop_neural_network import BishopNeuralNetwork


def numerical_gradient(
    model: BishopNeuralNetwork,
    X: np.ndarray,
    y: np.ndarray,
    epsilon: float = 1e-6,
) -> np.ndarray:
    original = model.flatten_parameters()
    numerical = np.zeros_like(original)
    y = np.asarray(y, dtype=float).reshape(-1, 1)

    for index in range(original.size):
        plus = original.copy()
        minus = original.copy()
        plus[index] += epsilon
        minus[index] -= epsilon
        model.set_parameters(plus)
        plus_pred, _ = model.forward(X)
        plus_loss = model.compute_loss(plus_pred, y)
        model.set_parameters(minus)
        minus_pred, _ = model.forward(X)
        minus_loss = model.compute_loss(minus_pred, y)
        numerical[index] = (plus_loss - minus_loss) / (2.0 * epsilon)

    model.set_parameters(original)
    return numerical


def relative_gradient_errors(
    analytical: np.ndarray, numerical: np.ndarray, epsilon: float = 1e-12
) -> np.ndarray:
    analytical = np.asarray(analytical)
    numerical = np.asarray(numerical)
    denominator = np.abs(analytical) + np.abs(numerical) + epsilon
    return np.abs(analytical - numerical) / denominator
