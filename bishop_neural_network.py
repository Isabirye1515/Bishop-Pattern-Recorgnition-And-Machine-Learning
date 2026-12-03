"""Manual NumPy implementation of the Bishop Chapter 5 feed-forward network."""

from __future__ import annotations

from typing import Dict, Iterable, Tuple

import numpy as np


def tanh_activation(a: np.ndarray) -> np.ndarray:
    return np.tanh(a)


def tanh_derivative(a: np.ndarray) -> np.ndarray:
    z = np.tanh(a)
    return 1.0 - z * z


def sum_of_squares_error(y_pred: np.ndarray, target: np.ndarray) -> float:
    """E = 1/2 sum_n (y_n - t_n)^2."""
    residual = np.asarray(y_pred) - np.asarray(target)
    return float(0.5 * np.sum(residual * residual))


def mean_squared_error_bishop(y_pred: np.ndarray, target: np.ndarray) -> float:
    """Bishop sum-of-squares error divided by the number of observations."""
    residual = np.asarray(y_pred) - np.asarray(target)
    return float(0.5 * np.mean(residual * residual))


mse_loss = mean_squared_error_bishop


class BishopNeuralNetwork:
    """Two-layer feed-forward regression network implemented with NumPy.

    Bishop Chapter 5 equations:
      A1 = X W1 + b1
      Z1 = tanh(A1)
      Y  = Z1 W2 + b2
    """

    def __init__(
        self,
        input_size: int,
        hidden_size: int = 10,
        learning_rate: float = 0.001,
        regularization: float = 0.0,
        random_seed: int = 42,
        batch_size: int | None = None,
    ) -> None:
        self.input_size = int(input_size)
        self.hidden_size = int(hidden_size)
        self.learning_rate = float(learning_rate)
        self.regularization = float(regularization)
        self.random_seed = int(random_seed)
        self.batch_size = batch_size
        self.training_loss: list[float] = []
        self.validation_loss: list[float] = []
        self.initialize_parameters()

    def initialize_parameters(self) -> None:
        rng = np.random.default_rng(self.random_seed)
        limit1 = np.sqrt(6.0 / (self.input_size + self.hidden_size))
        limit2 = np.sqrt(6.0 / (self.hidden_size + 1))
        self.W1 = rng.uniform(-limit1, limit1, (self.input_size, self.hidden_size))
        self.b1 = np.zeros((1, self.hidden_size), dtype=float)
        self.W2 = rng.uniform(-limit2, limit2, (self.hidden_size, 1))
        self.b2 = np.zeros((1, 1), dtype=float)

    def forward(self, X: np.ndarray) -> Tuple[np.ndarray, Dict[str, np.ndarray]]:
        X = np.asarray(X, dtype=float)
        if X.ndim != 2 or X.shape[1] != self.input_size:
            raise ValueError(
                f"X must have shape (N, {self.input_size}); received {X.shape}"
            )
        # Bishop Chapter 5: hidden pre-activation and activation.
        A1 = X @ self.W1 + self.b1
        Z1 = tanh_activation(A1)
        # Bishop Chapter 5: linear output activation for regression.
        Y = Z1 @ self.W2 + self.b2
        cache = {"X": X, "A1": A1, "Z1": Z1, "Y": Y}
        return Y, cache

    def predict(self, X: np.ndarray) -> np.ndarray:
        y, _ = self.forward(X)
        return y

    def compute_loss(
        self, y_pred: np.ndarray, y: np.ndarray
    ) -> float:
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        residual = np.asarray(y_pred).reshape(-1, 1) - y
        data_loss = 0.5 * np.mean(residual * residual)
        weight_penalty = 0.5 * self.regularization * (
            np.sum(self.W1 * self.W1) + np.sum(self.W2 * self.W2)
        )
        return float(data_loss + weight_penalty)

    def backward(
        self, X: np.ndarray, y: np.ndarray, cache: Dict[str, np.ndarray]
    ) -> Dict[str, np.ndarray]:
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        Z1 = cache["Z1"]
        A1 = cache["A1"]
        Y = cache["Y"]
        n = X.shape[0]

        # Bishop Chapter 5, linear output: delta^(2) = Y - T.
        delta2 = (Y - y) / n
        grad_W2 = Z1.T @ delta2 + self.regularization * self.W2
        grad_b2 = np.sum(delta2, axis=0, keepdims=True)

        # Bishop Chapter 5: delta^(1) =
        # (delta^(2) (W^(2))^T) odot (1 - tanh(A1)^2).
        delta1 = (delta2 @ self.W2.T) * tanh_derivative(A1)
        grad_W1 = X.T @ delta1 + self.regularization * self.W1
        grad_b1 = np.sum(delta1, axis=0, keepdims=True)
        return {
            "W1": grad_W1,
            "b1": grad_b1,
            "W2": grad_W2,
            "b2": grad_b2,
        }

    def update_parameters(self, gradients: Dict[str, np.ndarray]) -> None:
        self.W1 -= self.learning_rate * gradients["W1"]
        self.b1 -= self.learning_rate * gradients["b1"]
        self.W2 -= self.learning_rate * gradients["W2"]
        self.b2 -= self.learning_rate * gradients["b2"]

    def fit(
        self,
        X: np.ndarray,
        y: np.ndarray,
        X_validation: np.ndarray | None = None,
        y_validation: np.ndarray | None = None,
        epochs: int = 1000,
    ) -> "BishopNeuralNetwork":
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        rng = np.random.default_rng(self.random_seed)
        batch_size = self.batch_size or X.shape[0]
        if batch_size <= 0:
            raise ValueError("batch_size must be positive")

        self.training_loss = []
        self.validation_loss = []
        for _ in range(int(epochs)):
            indices = rng.permutation(X.shape[0])
            for start in range(0, X.shape[0], batch_size):
                batch = indices[start:start + batch_size]
                y_pred, cache = self.forward(X[batch])
                gradients = self.backward(X[batch], y[batch], cache)
                self.update_parameters(gradients)

            train_pred, _ = self.forward(X)
            self.training_loss.append(self.compute_loss(train_pred, y))
            if X_validation is not None and y_validation is not None:
                val_pred, _ = self.forward(X_validation)
                self.validation_loss.append(
                    self.compute_loss(val_pred, np.asarray(y_validation).reshape(-1, 1))
                )
        return self

    def flatten_parameters(self) -> np.ndarray:
        return np.concatenate(
            [self.W1.ravel(), self.b1.ravel(), self.W2.ravel(), self.b2.ravel()]
        )

    def set_parameters(self, flat: np.ndarray) -> None:
        flat = np.asarray(flat, dtype=float)
        n1 = self.W1.size
        n2 = self.b1.size
        n3 = self.W2.size
        cursor = 0
        self.W1 = flat[cursor:cursor + n1].reshape(self.W1.shape)
        cursor += n1
        self.b1 = flat[cursor:cursor + n2].reshape(self.b1.shape)
        cursor += n2
        self.W2 = flat[cursor:cursor + n3].reshape(self.W2.shape)
        cursor += n3
        self.b2 = flat[cursor:].reshape(self.b2.shape)

    def analytical_gradient(
        self, X: np.ndarray, y: np.ndarray
    ) -> np.ndarray:
        _, cache = self.forward(X)
        grads = self.backward(X, y, cache)
        return np.concatenate(
            [grads["W1"].ravel(), grads["b1"].ravel(),
             grads["W2"].ravel(), grads["b2"].ravel()]
        )

    def evaluate(self, X: np.ndarray, y: np.ndarray) -> Dict[str, float]:
        y = np.asarray(y, dtype=float).reshape(-1)
        pred = self.predict(X).reshape(-1)
        residual = pred - y
        mse = float(np.mean(residual * residual))
        mae = float(np.mean(np.abs(residual)))
        total = float(np.sum((y - np.mean(y)) ** 2))
        r2 = float(1.0 - np.sum(residual * residual) / total) if total > 0 else 0.0
        return {"mse": mse, "rmse": float(np.sqrt(mse)), "mae": mae, "r2": r2}
