"""Practical numerical Hessian utilities for a BishopNeuralNetwork."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from bishop_neural_network import BishopNeuralNetwork


@dataclass
class HessianResult:
    matrix: np.ndarray
    eigenvalues: np.ndarray
    eigenvectors: np.ndarray
    condition_number: float
    symmetry_error: float


def numerical_hessian(
    model: BishopNeuralNetwork,
    X: np.ndarray,
    y: np.ndarray,
    epsilon: float = 1e-4,
) -> np.ndarray:
    """Numerically Hessian = finite differences of the analytical gradient."""
    original = model.flatten_parameters()
    size = original.size
    hessian = np.zeros((size, size), dtype=float)

    for i in range(size):
        plus = original.copy()
        minus = original.copy()
        plus[i] += epsilon
        minus[i] -= epsilon

        model.set_parameters(plus)
        gradient_plus = model.analytical_gradient(X, y)
        model.set_parameters(minus)
        gradient_minus = model.analytical_gradient(X, y)
        hessian[:, i] = (gradient_plus - gradient_minus) / (2.0 * epsilon)

    model.set_parameters(original)
    hessian = 0.5 * (hessian + hessian.T)
    return hessian


def analyze_hessian(hessian: np.ndarray) -> HessianResult:
    eigenvalues, eigenvectors = np.linalg.eigh(hessian)
    symmetry_error = float(
        np.max(np.abs(hessian - hessian.T)) if hessian.size else 0.0
    )
    absolute = np.abs(eigenvalues)
    nonzero = absolute[absolute > 1e-12]
    condition = (
        float(np.max(nonzero) / np.min(nonzero)) if nonzero.size else float("inf")
    )
    return HessianResult(
        matrix=hessian,
        eigenvalues=eigenvalues,
        eigenvectors=eigenvectors,
        condition_number=condition,
        symmetry_error=symmetry_error,
    )
