"""Bishop Chapter 5.6 Mixture Density Network implemented with NumPy."""

from __future__ import annotations

import numpy as np


def softmax(values: np.ndarray) -> np.ndarray:
    shifted = values - np.max(values, axis=1, keepdims=True)
    exp_values = np.exp(np.clip(shifted, -700.0, 700.0))
    return exp_values / np.sum(exp_values, axis=1, keepdims=True)


def logsumexp(values: np.ndarray, axis: int = 1) -> np.ndarray:
    maximum = np.max(values, axis=axis, keepdims=True)
    return (maximum + np.log(
        np.sum(np.exp(values - maximum), axis=axis, keepdims=True)
    ))[..., 0] if axis == 1 else maximum[..., 0] + np.log(
        np.sum(np.exp(values - maximum), axis=axis, keepdims=True)
    )


class BishopMixtureDensityNetwork:
    """A tanh hidden layer with mixing, mean, and positive scale outputs."""

    def __init__(
        self,
        input_size: int,
        components: int = 3,
        hidden_size: int = 10,
        learning_rate: float = 0.001,
        regularization: float = 0.0,
        random_seed: int = 42,
    ) -> None:
        self.input_size = int(input_size)
        self.components = int(components)
        self.hidden_size = int(hidden_size)
        self.learning_rate = float(learning_rate)
        self.regularization = float(regularization)
        rng = np.random.default_rng(random_seed)
        limit1 = np.sqrt(6.0 / (input_size + hidden_size))
        limit2 = np.sqrt(6.0 / (hidden_size + 3 * components))
        self.W1 = rng.uniform(-limit1, limit1, (input_size, hidden_size))
        self.b1 = np.zeros((1, hidden_size))
        self.W2 = rng.uniform(
            -limit2, limit2, (hidden_size, 3 * components)
        )
        self.b2 = np.zeros((1, 3 * components))
        self.training_loss: list[float] = []

    def forward(
        self, X: np.ndarray
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[str, np.ndarray]]:
        X = np.asarray(X, dtype=float)
        A1 = X @ self.W1 + self.b1
        Z1 = np.tanh(A1)
        raw = Z1 @ self.W2 + self.b2
        k = self.components
        mixing = softmax(raw[:, :k])
        means = raw[:, k:2 * k]
        log_scales = np.clip(raw[:, 2 * k:3 * k], -20.0, 20.0)
        scales = np.exp(log_scales)
        cache = {"X": X, "A1": A1, "Z1": Z1, "raw": raw}
        return mixing, means, scales, cache

    def negative_log_likelihood(
        self, X: np.ndarray, y: np.ndarray
    ) -> float:
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        mixing, means, scales, _ = self.forward(X)
        residual = y - means
        log_components = (
            np.log(np.clip(mixing, 1e-300, 1.0))
            - np.log(np.sqrt(2.0 * np.pi) * scales)
            - 0.5 * (residual / scales) ** 2
        )
        log_mixture = np.log(
            np.sum(
                np.clip(mixing, 1e-300, 1.0)
                * np.exp(
                    -np.log(np.sqrt(2.0 * np.pi) * scales)
                    - 0.5 * (residual / scales) ** 2
                ),
                axis=1,
                keepdims=True,
            )
        )
        return float(-np.mean(log_mixture))

    def backward(
        self, X: np.ndarray, y: np.ndarray, cache: dict[str, np.ndarray]
    ) -> dict[str, np.ndarray]:
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        mixing, means, scales, _ = self.forward(X)
        Z1 = cache["Z1"]
        A1 = cache["A1"]
        k = self.components
        residual = y - means
        gaussians = (
            np.exp(-0.5 * (residual / scales) ** 2)
            / (np.sqrt(2.0 * np.pi) * scales)
        )
        weighted = mixing * gaussians
        responsibility = weighted / np.maximum(
            np.sum(weighted, axis=1, keepdims=True), 1e-300
        )

        raw_grad = np.zeros_like(cache["raw"])
        # NLL derivative for the softmax mixing parameters.
        raw_grad[:, :k] = (mixing - responsibility) / X.shape[0]
        # NLL derivatives for Gaussian means and log-scales.
        raw_grad[:, k:2 * k] = (
            responsibility * (means - y) / (scales * scales)
        ) / X.shape[0]
        raw_grad[:, 2 * k:3 * k] = (
            responsibility
            * (1.0 - (residual * residual) / (scales * scales))
        ) / X.shape[0]

        grad_W2 = Z1.T @ raw_grad + self.regularization * self.W2
        grad_b2 = np.sum(raw_grad, axis=0, keepdims=True)
        delta1 = (raw_grad @ self.W2.T) * (1.0 - Z1 * Z1)
        grad_W1 = X.T @ delta1 + self.regularization * self.W1
        grad_b1 = np.sum(delta1, axis=0, keepdims=True)
        return {"W1": grad_W1, "b1": grad_b1,
                "W2": grad_W2, "b2": grad_b2}

    def fit(self, X: np.ndarray, y: np.ndarray, epochs: int = 500) -> "BishopMixtureDensityNetwork":
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float).reshape(-1, 1)
        rng = np.random.default_rng(42)
        for _ in range(int(epochs)):
            for batch in [rng.permutation(X.shape[0])]:
                _, _, _, cache = self.forward(X[batch])
                gradients = self.backward(X[batch], y[batch], cache)
                self.W1 -= self.learning_rate * gradients["W1"]
                self.b1 -= self.learning_rate * gradients["b1"]
                self.W2 -= self.learning_rate * gradients["W2"]
                self.b2 -= self.learning_rate * gradients["b2"]
            self.training_loss.append(self.negative_log_likelihood(X, y))
        return self
