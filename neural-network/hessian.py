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

    try:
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
    finally:
        model.set_parameters(original)
    hessian = 0.5 * (hessian + hessian.T)
    return hessian


def numerical_hessian_diagonal(
    model: BishopNeuralNetwork,
    X: np.ndarray,
    y: np.ndarray,
    epsilon: float = 1e-4,
) -> np.ndarray:
    """Estimate Hessian diagonal in O(P) gradient evaluations and O(P) memory."""
    original = model.flatten_parameters()
    diagonal = np.zeros_like(original)
    try:
        for index in range(original.size):
            plus = original.copy()
            minus = original.copy()
            plus[index] += epsilon
            minus[index] -= epsilon
            model.set_parameters(plus)
            gradient_plus = model.analytical_gradient(X, y)
            model.set_parameters(minus)
            gradient_minus = model.analytical_gradient(X, y)
            diagonal[index] = (
                gradient_plus[index] - gradient_minus[index]
            ) / (2.0 * epsilon)
    finally:
        model.set_parameters(original)
    return diagonal


def hessian_vector_product(
    model: BishopNeuralNetwork,
    X: np.ndarray,
    y: np.ndarray,
    vector: np.ndarray,
    epsilon: float = 1e-4,
) -> np.ndarray:
    """Approximate H v using two analytical-gradient evaluations."""
    original = model.flatten_parameters()
    direction = np.asarray(vector, dtype=float).reshape(-1)
    if direction.shape != original.shape:
        raise ValueError(f"vector must have shape {original.shape}.")
    norm = float(np.linalg.norm(direction))
    if norm == 0.0:
        return np.zeros_like(direction)
    step = epsilon / norm
    try:
        model.set_parameters(original + step * direction)
        gradient_plus = model.analytical_gradient(X, y)
        model.set_parameters(original - step * direction)
        gradient_minus = model.analytical_gradient(X, y)
    finally:
        model.set_parameters(original)
    return (gradient_plus - gradient_minus) / (2.0 * step)


def analyze_hessian(hessian: np.ndarray) -> HessianResult:
    hessian = np.asarray(hessian, dtype=float)
    if hessian.ndim != 2 or hessian.shape[0] != hessian.shape[1]:
        raise ValueError("Hessian must be a square matrix.")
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
