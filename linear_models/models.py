"""Transparent NumPy linear regression and logistic classification models."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


def _design_matrix(inputs: np.ndarray) -> np.ndarray:
    values = np.asarray(inputs, dtype=float)
    if values.ndim != 2 or values.shape[0] == 0:
        raise ValueError("Inputs must be a non-empty two-dimensional array.")
    if not np.isfinite(values).all():
        raise ValueError("Inputs must contain only finite numbers.")
    return np.column_stack((np.ones(values.shape[0]), values))


def _softmax(values: np.ndarray) -> np.ndarray:
    shifted = values - np.max(values, axis=1, keepdims=True)
    exp_values = np.exp(np.clip(shifted, -700.0, 0.0))
    return exp_values / np.sum(exp_values, axis=1, keepdims=True)


@dataclass
class LinearPreprocessor:
    """Standardize selected features/targets and create polynomial basis columns."""

    feature_names: list[str]
    target_names: list[str]
    degree: int = 1
    feature_mean: np.ndarray | None = None
    feature_scale: np.ndarray | None = None
    target_mean: np.ndarray | None = None
    target_scale: np.ndarray | None = None
    imputation_values: np.ndarray | None = None

    def __post_init__(self) -> None:
        if not self.feature_names or not self.target_names:
            raise ValueError("At least one input feature and target are required.")
        if not 1 <= int(self.degree) <= 8:
            raise ValueError("Polynomial degree must be between 1 and 8.")

    def _raw_features(self, values: np.ndarray) -> np.ndarray:
        values = np.asarray(values, dtype=float)
        if values.ndim == 1:
            values = values.reshape(1, -1)
        if values.ndim != 2 or values.shape[1] != len(self.feature_names):
            raise ValueError(
                f"Expected inputs with shape (N, {len(self.feature_names)})."
            )
        return values

    def fit(self, inputs: np.ndarray, targets: np.ndarray) -> "LinearPreprocessor":
        X = self._raw_features(inputs)
        y = np.asarray(targets, dtype=float)
        if y.ndim == 1:
            y = y.reshape(-1, 1)
        if y.ndim != 2 or y.shape != (X.shape[0], len(self.target_names)):
            raise ValueError("Targets do not match the selected rows and target columns.")
        if not np.isfinite(y).all():
            raise ValueError("Targets must contain only finite numeric values.")
        medians = np.nanmedian(np.where(np.isfinite(X), X, np.nan), axis=0)
        medians = np.where(np.isfinite(medians), medians, 0.0)
        X = np.where(np.isfinite(X), X, medians)
        self.imputation_values = medians
        self.feature_mean = X.mean(axis=0)
        self.feature_scale = X.std(axis=0)
        self.feature_scale = np.where(self.feature_scale > 1e-12, self.feature_scale, 1.0)
        self.target_mean = y.mean(axis=0)
        self.target_scale = y.std(axis=0)
        self.target_scale = np.where(self.target_scale > 1e-12, self.target_scale, 1.0)
        return self

    def transform_features(self, inputs: np.ndarray) -> np.ndarray:
        if self.feature_mean is None or self.feature_scale is None or self.imputation_values is None:
            raise RuntimeError("Preprocessor has not been fit.")
        X = self._raw_features(inputs)
        X = np.where(np.isfinite(X), X, self.imputation_values)
        X = (X - self.feature_mean) / self.feature_scale
        basis = [X**power for power in range(1, self.degree + 1)]
        return np.concatenate(basis, axis=1)

    def transform_targets(self, targets: np.ndarray) -> np.ndarray:
        if self.target_mean is None or self.target_scale is None:
            raise RuntimeError("Preprocessor has not been fit.")
        y = np.asarray(targets, dtype=float)
        if y.ndim == 1:
            y = y.reshape(-1, 1)
        return (y - self.target_mean) / self.target_scale

    def inverse_targets(self, targets: np.ndarray) -> np.ndarray:
        if self.target_mean is None or self.target_scale is None:
            raise RuntimeError("Preprocessor has not been fit.")
        y = np.asarray(targets, dtype=float)
        if y.ndim == 1:
            y = y.reshape(-1, 1)
        result = y * self.target_scale + self.target_mean
        return result.reshape(-1) if result.shape[1] == 1 else result


class LinearRegressionModel:
    """Multiple-target linear regression with least-squares or gradient solvers."""

    model_type = "regression"

    def __init__(self, ridge: float = 0.0) -> None:
        if ridge < 0 or not np.isfinite(ridge):
            raise ValueError("Ridge strength must be finite and non-negative.")
        self.ridge = float(ridge)
        self.weights: np.ndarray | None = None
        self.training_loss: list[float] = []
        self.validation_loss: list[float] = []

    def predict(self, inputs: np.ndarray) -> np.ndarray:
        if self.weights is None:
            raise RuntimeError("Fit the regression model before predicting.")
        return _design_matrix(inputs) @ self.weights

    def loss(self, inputs: np.ndarray, targets: np.ndarray) -> float:
        y = np.asarray(targets, dtype=float)
        if y.ndim == 1:
            y = y.reshape(-1, 1)
        residual = self.predict(inputs) - y
        return float(0.5 * np.mean(residual**2) + 0.5 * self.ridge * np.sum(self.weights[1:] ** 2))

    def fit(
        self,
        inputs: np.ndarray,
        targets: np.ndarray,
        *,
        solver: str = "least_squares",
        learning_rate: float = 0.03,
        epochs: int = 300,
        optimizer: str = "batch",
        validation_data: tuple[np.ndarray, np.ndarray] | None = None,
        seed: int = 42,
    ) -> "LinearRegressionModel":
        X = _design_matrix(inputs)
        y = np.asarray(targets, dtype=float)
        if y.ndim == 1:
            y = y.reshape(-1, 1)
        if y.ndim != 2 or y.shape[0] != X.shape[0] or not np.isfinite(y).all():
            raise ValueError("Targets must be finite and have one row per input.")
        if solver not in {"least_squares", "gradient_descent"}:
            raise ValueError("solver must be least_squares or gradient_descent.")
        if solver == "least_squares":
            if self.ridge:
                penalty = np.sqrt(self.ridge) * np.eye(X.shape[1])
                penalty[0, 0] = 0.0
                solve_X = np.vstack((X, penalty))
                solve_y = np.vstack((y, np.zeros((X.shape[1], y.shape[1]))))
            else:
                solve_X, solve_y = X, y
            self.weights = np.linalg.lstsq(solve_X, solve_y, rcond=None)[0]
            self.training_loss = [self.loss(inputs, y)]
            self.validation_loss = [
                self.loss(*validation_data) if validation_data else self.training_loss[-1]
            ]
            return self
        if not 0 < learning_rate <= 1 or not 1 <= epochs <= 10000:
            raise ValueError("Gradient descent requires learning_rate in (0, 1] and epochs in [1, 10000].")
        if optimizer not in {"batch", "sgd", "mini_batch", "momentum", "adam"}:
            raise ValueError("Unsupported gradient optimizer.")
        rng = np.random.default_rng(seed)
        self.weights = np.zeros((X.shape[1], y.shape[1]), dtype=float)
        velocity = np.zeros_like(self.weights)
        first_moment = np.zeros_like(self.weights)
        second_moment = np.zeros_like(self.weights)
        step = 0
        batch_size = X.shape[0] if optimizer == "batch" else (
            1 if optimizer == "sgd" else min(32, X.shape[0])
        )
        for _ in range(epochs):
            order = rng.permutation(X.shape[0])
            for start in range(0, X.shape[0], batch_size):
                indices = order[start:start + batch_size]
                xb, yb = X[indices], y[indices]
                gradient = xb.T @ (xb @ self.weights - yb) / xb.shape[0]
                gradient[1:] += self.ridge * self.weights[1:]
                step += 1
                if optimizer == "momentum":
                    velocity = 0.9 * velocity + gradient
                    update = velocity
                elif optimizer == "adam":
                    first_moment = 0.9 * first_moment + 0.1 * gradient
                    second_moment = 0.999 * second_moment + 0.001 * gradient**2
                    m_hat = first_moment / (1.0 - 0.9**step)
                    v_hat = second_moment / (1.0 - 0.999**step)
                    update = m_hat / (np.sqrt(v_hat) + 1e-8)
                else:
                    update = gradient
                self.weights -= learning_rate * update
            self.training_loss.append(self.loss(inputs, y))
            self.validation_loss.append(
                self.loss(*validation_data) if validation_data else self.training_loss[-1]
            )
        return self

    def evaluate(self, inputs: np.ndarray, targets: np.ndarray) -> dict[str, float]:
        actual = np.asarray(targets, dtype=float)
        if actual.ndim == 1:
            actual = actual.reshape(-1, 1)
        prediction = self.predict(inputs)
        residual = prediction - actual
        denominator = np.sum((actual - actual.mean(axis=0, keepdims=True)) ** 2)
        return {
            "mse": float(np.mean(residual**2)),
            "rmse": float(np.sqrt(np.mean(residual**2))),
            "mae": float(np.mean(np.abs(residual))),
            "r2": float(1 - np.sum(residual**2) / denominator) if denominator > 0 else 0.0,
        }


class LogisticRegressionModel:
    """Binary or multiclass logistic regression with stable cross-entropy."""

    model_type = "classification"

    def __init__(self, ridge: float = 0.0) -> None:
        if ridge < 0 or not np.isfinite(ridge):
            raise ValueError("Ridge strength must be finite and non-negative.")
        self.ridge = float(ridge)
        self.weights: np.ndarray | None = None
        self.classes: np.ndarray | None = None
        self.training_loss: list[float] = []
        self.validation_loss: list[float] = []

    @property
    def class_count(self) -> int:
        return 2 if self.classes is not None and len(self.classes) == 2 else (
            len(self.classes) if self.classes is not None else 0
        )

    def _labels(self, targets: np.ndarray, fit_classes: bool = False) -> np.ndarray:
        values = np.asarray(targets).reshape(-1)
        if fit_classes:
            self.classes = np.unique(values)
        if self.classes is None:
            raise RuntimeError("Classification model has not been fit.")
        lookup = {value: index for index, value in enumerate(self.classes.tolist())}
        try:
            return np.asarray([lookup[value] for value in values], dtype=int)
        except KeyError as error:
            raise ValueError(f"Unknown class label: {error.args[0]!r}.") from error

    def predict_proba(self, inputs: np.ndarray) -> np.ndarray:
        if self.weights is None or self.classes is None:
            raise RuntimeError("Fit the classifier before predicting.")
        scores = _design_matrix(inputs) @ self.weights
        if len(self.classes) == 2:
            positive = 1.0 / (1.0 + np.exp(-np.clip(scores[:, 0], -60, 60)))
            return np.column_stack((1.0 - positive, positive))
        return _softmax(scores)

    def predict(self, inputs: np.ndarray, threshold: float = 0.5) -> np.ndarray:
        probabilities = self.predict_proba(inputs)
        if len(self.classes) == 2:
            if not 0 <= threshold <= 1 or not np.isfinite(threshold):
                raise ValueError("Binary decision threshold must be between 0 and 1.")
            indices = (probabilities[:, 1] >= threshold).astype(int)
        else:
            indices = np.argmax(probabilities, axis=1)
        return self.classes[indices]

    def loss(self, inputs: np.ndarray, targets: np.ndarray) -> float:
        labels = self._labels(targets)
        probabilities = np.clip(self.predict_proba(inputs), 1e-12, 1.0)
        selected = probabilities[np.arange(len(labels)), labels]
        penalty = 0.5 * self.ridge * np.sum(self.weights[1:] ** 2)
        return float(-np.mean(np.log(selected)) + penalty)

    def fit(
        self,
        inputs: np.ndarray,
        targets: np.ndarray,
        *,
        learning_rate: float = 0.05,
        epochs: int = 300,
        optimizer: str = "batch",
        validation_data: tuple[np.ndarray, np.ndarray] | None = None,
        seed: int = 42,
    ) -> "LogisticRegressionModel":
        X = _design_matrix(inputs)
        labels = self._labels(targets, fit_classes=True)
        class_count = len(self.classes)
        if class_count < 2:
            raise ValueError("Classification requires at least two distinct classes.")
        if class_count > 100:
            raise ValueError("Classification supports at most 100 distinct classes.")
        if not 0 < learning_rate <= 1 or not 1 <= epochs <= 10000:
            raise ValueError("learning_rate must be in (0, 1] and epochs in [1, 10000].")
        if optimizer not in {"batch", "sgd", "mini_batch", "momentum", "adam"}:
            raise ValueError("Unsupported gradient optimizer.")
        output_count = 1 if class_count == 2 else class_count
        one_hot = np.eye(output_count)[labels] if class_count > 2 else labels.reshape(-1, 1)
        self.weights = np.zeros((X.shape[1], output_count), dtype=float)
        rng = np.random.default_rng(seed)
        velocity = np.zeros_like(self.weights)
        first_moment = np.zeros_like(self.weights)
        second_moment = np.zeros_like(self.weights)
        step = 0
        batch_size = X.shape[0] if optimizer == "batch" else (
            1 if optimizer == "sgd" else min(32, X.shape[0])
        )
        for _ in range(epochs):
            order = rng.permutation(X.shape[0])
            for start in range(0, X.shape[0], batch_size):
                indices = order[start:start + batch_size]
                xb, yb = X[indices], one_hot[indices]
                scores = xb @ self.weights
                if class_count == 2:
                    probs = 1.0 / (1.0 + np.exp(-np.clip(scores, -60, 60)))
                else:
                    probs = _softmax(scores)
                gradient = xb.T @ (probs - yb) / xb.shape[0]
                gradient[1:] += self.ridge * self.weights[1:]
                step += 1
                if optimizer == "momentum":
                    velocity = 0.9 * velocity + gradient
                    update = velocity
                elif optimizer == "adam":
                    first_moment = 0.9 * first_moment + 0.1 * gradient
                    second_moment = 0.999 * second_moment + 0.001 * gradient**2
                    update = (first_moment / (1 - 0.9**step)) / (
                        np.sqrt(second_moment / (1 - 0.999**step)) + 1e-8
                    )
                else:
                    update = gradient
                self.weights -= learning_rate * update
            self.training_loss.append(self.loss(inputs, targets))
            self.validation_loss.append(
                self.loss(*validation_data) if validation_data else self.training_loss[-1]
            )
        return self

    def evaluate(
        self,
        inputs: np.ndarray,
        targets: np.ndarray,
        threshold: float = 0.5,
    ) -> dict[str, object]:
        actual_indices = self._labels(targets)
        probabilities = self.predict_proba(inputs)
        predicted_indices = self._labels(self.predict(inputs, threshold=threshold))
        class_count = len(self.classes)
        confusion = np.zeros((class_count, class_count), dtype=int)
        np.add.at(confusion, (actual_indices, predicted_indices), 1)
        precision, recall, f1 = [], [], []
        for class_index in range(class_count):
            tp = confusion[class_index, class_index]
            fp = confusion[:, class_index].sum() - tp
            fn = confusion[class_index, :].sum() - tp
            p = tp / (tp + fp) if tp + fp else 0.0
            r = tp / (tp + fn) if tp + fn else 0.0
            precision.append(p)
            recall.append(r)
            f1.append(2 * p * r / (p + r) if p + r else 0.0)
        return {
            "accuracy": float(np.mean(actual_indices == predicted_indices)),
            "precision": float(np.mean(precision)),
            "recall": float(np.mean(recall)),
            "f1": float(np.mean(f1)),
            "log_loss": self.loss(inputs, targets),
            "confusion_matrix": confusion.tolist(),
            "classes": self.classes.tolist(),
        }


def bayesian_linear_predictive(
    inputs: np.ndarray,
    targets: np.ndarray,
    query: np.ndarray,
    *,
    prior_precision: float = 1.0,
    noise_precision: float | None = None,
) -> dict[str, np.ndarray]:
    """Conjugate Bayesian linear regression with a Gaussian weight prior."""
    if prior_precision <= 0 or not np.isfinite(prior_precision):
        raise ValueError("prior_precision must be finite and positive.")
    X = _design_matrix(inputs)
    Q = _design_matrix(query)
    y = np.asarray(targets, dtype=float)
    if y.ndim == 1:
        y = y.reshape(-1, 1)
    if y.shape[0] != X.shape[0] or not np.isfinite(y).all():
        raise ValueError("Targets must be finite and align with inputs.")
    if noise_precision is None:
        fit = np.linalg.lstsq(X, y, rcond=None)[0]
        residual = y - X @ fit
        noise_precision = 1.0 / max(float(np.mean(residual**2)), 1e-8)
    if noise_precision <= 0 or not np.isfinite(noise_precision):
        raise ValueError("noise_precision must be finite and positive.")
    precision = prior_precision * np.eye(X.shape[1]) + noise_precision * X.T @ X
    covariance = np.linalg.solve(precision, np.eye(precision.shape[0]))
    mean = noise_precision * covariance @ X.T @ y
    predictive_mean = Q @ mean
    predictive_variance = (1.0 / noise_precision) + np.einsum(
        "ij,jk,ik->i", Q, covariance, Q
    )
    return {
        "mean": predictive_mean,
        "variance": np.repeat(predictive_variance[:, None], y.shape[1], axis=1),
        "weight_mean": mean,
        "weight_covariance": covariance,
    }


def polynomial_basis(inputs: np.ndarray, degree: int) -> np.ndarray:
    """Create per-feature polynomial powers, without cross-feature interactions."""
    if not 1 <= int(degree) <= 8:
        raise ValueError("Polynomial degree must be between 1 and 8.")
    values = np.asarray(inputs, dtype=float)
    if values.ndim == 1:
        values = values.reshape(-1, 1)
    return np.concatenate([values**power for power in range(1, degree + 1)], axis=1)
