"""Manual NumPy feed-forward network for Bishop Chapter 5."""

from __future__ import annotations

from typing import Dict, Sequence, Tuple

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
    """Bishop sum-of-squares error averaged over observations and outputs."""
    residual = np.asarray(y_pred) - np.asarray(target)
    return float(0.5 * np.mean(residual * residual))


mse_loss = mean_squared_error_bishop


def _sigmoid(values: np.ndarray) -> np.ndarray:
    values = np.clip(values, -60.0, 60.0)
    return 1.0 / (1.0 + np.exp(-values))


def _softmax(values: np.ndarray) -> np.ndarray:
    shifted = values - np.max(values, axis=1, keepdims=True)
    exponentials = np.exp(np.clip(shifted, -700.0, 0.0))
    return exponentials / np.sum(exponentials, axis=1, keepdims=True)


def _canonical_activation(name: str) -> str:
    aliases = {
        "identity": "linear",
        "logistic": "sigmoid",
        "rectified_linear": "relu",
    }
    canonical = aliases.get(str(name).lower(), str(name).lower())
    if canonical not in {"linear", "relu", "sigmoid", "softmax", "tanh"}:
        raise ValueError(f"Unsupported activation: {name!r}.")
    return canonical


class BishopNeuralNetwork:
    """Fully connected network with arbitrary depth and output width.

    ``architecture`` includes input and output widths, for example
    ``[5, 8, 6, 4, 2]``. If omitted, the legacy ``hidden_size`` form builds
    ``[input_size, hidden_size, output_size]``.
    """

    def __init__(
        self,
        input_size: int,
        hidden_size: int = 10,
        learning_rate: float = 0.001,
        regularization: float = 0.0,
        random_seed: int = 42,
        batch_size: int | None = None,
        *,
        architecture: Sequence[int] | None = None,
        hidden_sizes: Sequence[int] | None = None,
        output_size: int = 1,
        activations: str | Sequence[str] | None = None,
        task_type: str = "regression",
        loss: str | None = None,
    ) -> None:
        self.input_size = int(input_size)
        if self.input_size < 1:
            raise ValueError("input_size must be positive.")
        if architecture is not None and hidden_sizes is not None:
            raise ValueError("Specify architecture or hidden_sizes, not both.")

        if architecture is not None:
            widths = [int(width) for width in architecture]
            if len(widths) < 2 or widths[0] != self.input_size:
                raise ValueError(
                    "architecture must include input_size as its first width "
                    "and at least one output layer."
                )
            self.output_size = widths[-1]
        else:
            hidden = (
                [int(width) for width in hidden_sizes]
                if hidden_sizes is not None
                else [int(hidden_size)]
            )
            self.output_size = int(output_size)
            widths = [self.input_size, *hidden, self.output_size]
        if any(width < 1 for width in widths):
            raise ValueError("Every architecture width must be positive.")

        self.architecture = tuple(widths)
        self.hidden_sizes = tuple(widths[1:-1])
        self.hidden_size = self.hidden_sizes[0] if self.hidden_sizes else 0
        self.layer_count = len(widths) - 1
        self.learning_rate = float(learning_rate)
        self.regularization = float(regularization)
        self.random_seed = int(random_seed)
        if not np.isfinite(self.learning_rate) or self.learning_rate <= 0.0:
            raise ValueError("learning_rate must be finite and positive.")
        if not np.isfinite(self.regularization) or self.regularization < 0.0:
            raise ValueError("regularization must be finite and non-negative.")
        self.batch_size = None if batch_size is None else int(batch_size)
        if self.batch_size is not None and self.batch_size < 1:
            raise ValueError("batch_size must be positive.")
        self.task_type = self._canonical_task_type(task_type)
        self.loss = self._canonical_loss(loss)
        self.activation_names = self._resolve_activations(activations)
        self.training_loss: list[float] = []
        self.validation_loss: list[float] = []
        self.initialize_parameters()

    def _canonical_task_type(self, task_type: str) -> str:
        task = str(task_type).lower().replace("-", "_")
        if task == "classification":
            task = "binary_classification" if self.output_size == 1 else "multiclass_classification"
        aliases = {"binary": "binary_classification", "multiclass": "multiclass_classification",
                   "multilabel": "multilabel_classification"}
        task = aliases.get(task, task)
        if task not in {
            "regression",
            "binary_classification",
            "multiclass_classification",
            "multilabel_classification",
        }:
            raise ValueError(f"Unsupported task_type: {task_type!r}.")
        if task == "binary_classification" and self.output_size != 1:
            raise ValueError("Binary classification requires output_size=1.")
        if task == "multiclass_classification" and self.output_size < 2:
            raise ValueError("Multiclass classification requires at least two outputs.")
        return task

    def _canonical_loss(self, loss: str | None) -> str:
        defaults = {
            "regression": "mse",
            "binary_classification": "binary_cross_entropy",
            "multiclass_classification": "cross_entropy",
            "multilabel_classification": "binary_cross_entropy",
        }
        name = defaults[self.task_type] if loss is None else str(loss).lower()
        aliases = {
            "mean_squared_error": "mse",
            "sum_of_squares": "mse",
            "bce": "binary_cross_entropy",
            "categorical_cross_entropy": "cross_entropy",
        }
        name = aliases.get(name, name)
        if name not in {"mse", "binary_cross_entropy", "cross_entropy"}:
            raise ValueError(f"Unsupported loss: {loss!r}.")
        if self.task_type == "regression" and name != "mse":
            raise ValueError("Regression currently requires the mse loss.")
        if self.task_type in {"binary_classification", "multilabel_classification"} and name != "binary_cross_entropy":
            raise ValueError(f"{self.task_type} requires binary_cross_entropy.")
        if self.task_type == "multiclass_classification" and name != "cross_entropy":
            raise ValueError("Multiclass classification requires cross_entropy.")
        return name

    def _resolve_activations(
        self, activations: str | Sequence[str] | None
    ) -> tuple[str, ...]:
        default_output = (
            "linear"
            if self.task_type == "regression"
            else "softmax"
            if self.task_type == "multiclass_classification"
            else "sigmoid"
        )
        if activations is None:
            names = ["tanh"] * (self.layer_count - 1) + [default_output]
        elif isinstance(activations, str):
            names = [_canonical_activation(activations)] * (self.layer_count - 1)
            names.append(default_output)
        else:
            names = [_canonical_activation(name) for name in activations]
            if len(names) == self.layer_count - 1:
                names.append(default_output)
            if len(names) != self.layer_count:
                raise ValueError(
                    "activations must contain one entry per layer (or one per "
                    "hidden layer, in which case the task's output activation is used)."
                )
        names = [_canonical_activation(name) for name in names]
        if self.loss == "binary_cross_entropy" and names[-1] != "sigmoid":
            raise ValueError("binary_cross_entropy requires a sigmoid output.")
        if self.loss == "cross_entropy" and names[-1] != "softmax":
            raise ValueError("cross_entropy requires a softmax output.")
        return tuple(names)

    def initialize_parameters(self) -> None:
        rng = np.random.default_rng(self.random_seed)
        self.weights: list[np.ndarray] = []
        self.biases: list[np.ndarray] = []
        for fan_in, fan_out in zip(self.architecture[:-1], self.architecture[1:]):
            limit = np.sqrt(6.0 / (fan_in + fan_out))
            self.weights.append(
                rng.uniform(-limit, limit, (fan_in, fan_out))
            )
            self.biases.append(np.zeros((1, fan_out), dtype=float))

    @property
    def W1(self) -> np.ndarray:
        return self.weights[0]

    @W1.setter
    def W1(self, value: np.ndarray) -> None:
        self.weights[0] = np.asarray(value, dtype=float)

    @property
    def b1(self) -> np.ndarray:
        return self.biases[0]

    @b1.setter
    def b1(self, value: np.ndarray) -> None:
        self.biases[0] = np.asarray(value, dtype=float)

    @property
    def W2(self) -> np.ndarray:
        return self.weights[-1]

    @W2.setter
    def W2(self, value: np.ndarray) -> None:
        self.weights[-1] = np.asarray(value, dtype=float)

    @property
    def b2(self) -> np.ndarray:
        return self.biases[-1]

    @b2.setter
    def b2(self, value: np.ndarray) -> None:
        self.biases[-1] = np.asarray(value, dtype=float)

    @staticmethod
    def _activate(values: np.ndarray, name: str) -> np.ndarray:
        if name == "linear":
            return values
        if name == "relu":
            return np.maximum(values, 0.0)
        if name == "sigmoid":
            return _sigmoid(values)
        if name == "softmax":
            return _softmax(values)
        return np.tanh(values)

    @staticmethod
    def _activation_derivative(
        pre_activation: np.ndarray, activation: np.ndarray, name: str
    ) -> np.ndarray:
        if name == "linear":
            return np.ones_like(pre_activation)
        if name == "relu":
            return (pre_activation > 0.0).astype(float)
        if name == "sigmoid":
            return activation * (1.0 - activation)
        if name == "tanh":
            return 1.0 - activation * activation
        raise ValueError("Softmax derivative is not element-wise.")

    @classmethod
    def _activation_vjp(
        cls,
        upstream: np.ndarray,
        pre_activation: np.ndarray,
        activation: np.ndarray,
        name: str,
    ) -> np.ndarray:
        if name == "softmax":
            return activation * (
                upstream - np.sum(upstream * activation, axis=1, keepdims=True)
            )
        return upstream * cls._activation_derivative(
            pre_activation, activation, name
        )

    def _prepare_targets(self, target: np.ndarray, sample_count: int) -> np.ndarray:
        values = np.asarray(target, dtype=float)
        if self.task_type == "multiclass_classification":
            if values.ndim == 1 or (values.ndim == 2 and values.shape[1] == 1):
                labels = values.reshape(-1)
                if labels.shape[0] != sample_count or not np.isfinite(labels).all():
                    raise ValueError("Targets must contain one finite class label per sample.")
                if np.any(labels != np.floor(labels)):
                    raise ValueError("Multiclass labels must be integer class indices.")
                indices = labels.astype(int)
                if np.any(indices < 0) or np.any(indices >= self.output_size):
                    raise ValueError(f"Class labels must be in [0, {self.output_size - 1}].")
                values = np.eye(self.output_size, dtype=float)[indices]
            elif values.ndim == 2 and values.shape == (sample_count, self.output_size):
                if (
                    not np.isfinite(values).all()
                    or np.any(values < 0.0)
                    or not np.allclose(np.sum(values, axis=1), 1.0, atol=1e-6)
                ):
                    raise ValueError("One-hot targets must be finite probability rows.")
            else:
                raise ValueError(
                    f"Multiclass targets must have shape (N,) or (N, {self.output_size})."
                )
        else:
            if values.ndim == 1:
                values = values.reshape(-1, 1)
            if values.shape != (sample_count, self.output_size):
                raise ValueError(
                    f"Targets must have shape (N, {self.output_size}); received {values.shape}."
                )
            if not np.isfinite(values).all():
                raise ValueError("Targets must be finite.")
            if self.task_type in {"binary_classification", "multilabel_classification"} and (
                np.any(values < 0.0) or np.any(values > 1.0)
            ):
                raise ValueError("Classification targets must be between 0 and 1.")
        return values

    def forward(self, X: np.ndarray) -> Tuple[np.ndarray, Dict[str, object]]:
        X = np.asarray(X, dtype=float)
        if X.ndim != 2 or X.shape[1] != self.input_size:
            raise ValueError(
                f"X must have shape (N, {self.input_size}); received {X.shape}."
            )
        if X.shape[0] == 0 or not np.isfinite(X).all():
            raise ValueError("X must contain finite values for at least one sample.")

        layer_activations = [X]
        pre_activations = []
        values = X
        for weights, biases, activation_name in zip(
            self.weights, self.biases, self.activation_names
        ):
            pre_activation = values @ weights + biases
            values = self._activate(pre_activation, activation_name)
            pre_activations.append(pre_activation)
            layer_activations.append(values)
        cache: Dict[str, object] = {
            "activations": layer_activations,
            "pre_activations": pre_activations,
            "Y": values,
        }
        if self.layer_count > 1:
            cache["A1"] = pre_activations[0]
            cache["Z1"] = layer_activations[1]
        else:
            cache["A1"] = pre_activations[0]
            cache["Z1"] = layer_activations[0]
        return values, cache

    def predict(self, X: np.ndarray) -> np.ndarray:
        prediction, _ = self.forward(X)
        return prediction

    def _data_loss(self, y_pred: np.ndarray, y: np.ndarray) -> float:
        if self.loss == "mse":
            return float(0.5 * np.mean((y_pred - y) ** 2))
        probabilities = np.clip(y_pred, 1e-12, 1.0 - 1e-12)
        if self.loss == "binary_cross_entropy":
            return float(
                -np.mean(y * np.log(probabilities) + (1.0 - y) * np.log(1.0 - probabilities))
            )
        return float(-np.mean(np.sum(y * np.log(probabilities), axis=1)))

    def compute_loss(self, y_pred: np.ndarray, y: np.ndarray) -> float:
        predictions = np.asarray(y_pred, dtype=float)
        if predictions.ndim != 2 or predictions.shape[1] != self.output_size:
            raise ValueError(
                f"Predictions must have shape (N, {self.output_size}); received {predictions.shape}."
            )
        targets = self._prepare_targets(y, predictions.shape[0])
        data_loss = self._data_loss(predictions, targets)
        penalty = 0.5 * self.regularization * sum(
            float(np.sum(weights * weights)) for weights in self.weights
        )
        return float(data_loss + penalty)

    def backward(
        self, X: np.ndarray, y: np.ndarray, cache: Dict[str, object]
    ) -> Dict[str, np.ndarray]:
        X = np.asarray(X, dtype=float)
        if X.ndim != 2 or X.shape[1] != self.input_size or X.shape[0] == 0:
            raise ValueError(f"X must have shape (N, {self.input_size}) with N > 0.")
        targets = self._prepare_targets(y, X.shape[0])
        layer_activations = cache["activations"]
        pre_activations = cache["pre_activations"]
        predictions = np.asarray(cache["Y"], dtype=float)
        sample_count = X.shape[0]

        if self.loss == "cross_entropy":
            delta = (predictions - targets) / sample_count
        elif self.loss == "binary_cross_entropy":
            delta = (predictions - targets) / predictions.size
        else:
            delta = (predictions - targets) / predictions.size
            delta = self._activation_vjp(
                delta,
                pre_activations[-1],
                layer_activations[-1],
                self.activation_names[-1],
            )

        gradients: Dict[str, np.ndarray] = {}
        for layer_index in range(self.layer_count - 1, -1, -1):
            gradients[f"W{layer_index + 1}"] = (
                layer_activations[layer_index].T @ delta
                + self.regularization * self.weights[layer_index]
            )
            gradients[f"b{layer_index + 1}"] = np.sum(
                delta, axis=0, keepdims=True
            )
            if layer_index:
                propagated = delta @ self.weights[layer_index].T
                previous_activation = layer_activations[layer_index]
                previous_pre_activation = pre_activations[layer_index - 1]
                previous_name = self.activation_names[layer_index - 1]
                delta = self._activation_vjp(
                    propagated,
                    previous_pre_activation, previous_activation, previous_name
                )
        return gradients

    def update_parameters(self, gradients: Dict[str, np.ndarray]) -> None:
        for index in range(self.layer_count):
            self.weights[index] -= self.learning_rate * gradients[f"W{index + 1}"]
            self.biases[index] -= self.learning_rate * gradients[f"b{index + 1}"]

    def fit(
        self,
        X: np.ndarray,
        y: np.ndarray,
        X_validation: np.ndarray | None = None,
        y_validation: np.ndarray | None = None,
        epochs: int = 1000,
    ) -> "BishopNeuralNetwork":
        X = np.asarray(X, dtype=float)
        if X.ndim != 2 or X.shape[1] != self.input_size or X.shape[0] == 0:
            raise ValueError(f"X must have shape (N, {self.input_size}) with N > 0.")
        targets = self._prepare_targets(y, X.shape[0])
        if (X_validation is None) != (y_validation is None):
            raise ValueError("X_validation and y_validation must be provided together.")
        if X_validation is not None:
            X_validation = np.asarray(X_validation, dtype=float)
            if (
                X_validation.ndim != 2
                or X_validation.shape[1] != self.input_size
                or X_validation.shape[0] == 0
                or not np.isfinite(X_validation).all()
            ):
                raise ValueError("X_validation has an invalid shape or non-finite values.")
            validation_targets = self._prepare_targets(
                y_validation, X_validation.shape[0]
            )
        else:
            validation_targets = None

        epoch_count = int(epochs)
        if epoch_count < 1:
            raise ValueError("epochs must be positive.")
        batch_size = self.batch_size or X.shape[0]
        if int(batch_size) <= 0:
            raise ValueError("batch_size must be positive.")
        batch_size = int(batch_size)

        rng = np.random.default_rng(self.random_seed)
        self.training_loss = []
        self.validation_loss = []
        for _ in range(epoch_count):
            indices = rng.permutation(X.shape[0])
            for start in range(0, X.shape[0], batch_size):
                batch = indices[start:start + batch_size]
                _, cache = self.forward(X[batch])
                gradients = self.backward(X[batch], targets[batch], cache)
                self.update_parameters(gradients)

            self.training_loss.append(self.compute_loss(self.predict(X), targets))
            if X_validation is not None and validation_targets is not None:
                self.validation_loss.append(
                    self.compute_loss(self.predict(X_validation), validation_targets)
                )
        return self

    def flatten_parameters(self) -> np.ndarray:
        return np.concatenate(
            [
                value.ravel()
                for pair in zip(self.weights, self.biases)
                for value in pair
            ]
        )

    def set_parameters(self, flat: np.ndarray) -> None:
        values = np.asarray(flat, dtype=float).reshape(-1)
        expected = sum(weight.size + bias.size for weight, bias in zip(self.weights, self.biases))
        if values.size != expected:
            raise ValueError(f"Expected {expected} parameters; received {values.size}.")
        cursor = 0
        for index, (weight, bias) in enumerate(zip(self.weights, self.biases)):
            weight_end = cursor + weight.size
            self.weights[index] = values[cursor:weight_end].reshape(weight.shape).copy()
            cursor = weight_end
            bias_end = cursor + bias.size
            self.biases[index] = values[cursor:bias_end].reshape(bias.shape).copy()
            cursor = bias_end

    def analytical_gradient(self, X: np.ndarray, y: np.ndarray) -> np.ndarray:
        _, cache = self.forward(X)
        gradients = self.backward(X, y, cache)
        return np.concatenate(
            [
                value.ravel()
                for index in range(self.layer_count)
                for value in (
                    gradients[f"W{index + 1}"],
                    gradients[f"b{index + 1}"],
                )
            ]
        )

    def _activation_jacobian(
        self, pre_activation: np.ndarray, activation: np.ndarray, name: str
    ) -> np.ndarray:
        width = activation.shape[1]
        if name == "softmax":
            identity = np.eye(width, dtype=float)[None, :, :]
            return (
                activation[:, :, None] * identity
                - activation[:, :, None] * activation[:, None, :]
            )
        derivative = self._activation_derivative(
            pre_activation, activation, name
        )
        return derivative[:, :, None] * np.eye(width, dtype=float)[None, :, :]

    def input_jacobian(self, X: np.ndarray) -> np.ndarray:
        """Return dY/dX with shape (samples, outputs, input features)."""
        X = np.asarray(X, dtype=float)
        _, cache = self.forward(X)
        pre_activations = cache["pre_activations"]
        activations = cache["activations"]
        jacobian = np.broadcast_to(
            np.eye(self.input_size, dtype=float),
            (X.shape[0], self.input_size, self.input_size),
        ).copy()
        for index, (weights, name) in enumerate(
            zip(self.weights, self.activation_names)
        ):
            pre_jacobian = np.einsum("oi,nik->nok", weights.T, jacobian)
            activation_jacobian = self._activation_jacobian(
                pre_activations[index], activations[index + 1], name
            )
            jacobian = np.einsum(
                "nij,njk->nik", activation_jacobian, pre_jacobian
            )
        return jacobian

    def output_jacobian_wrt_activation(
        self, X: np.ndarray, layer: int
    ) -> np.ndarray:
        """Return dY/dZ^(layer) for a one-based hidden-layer index."""
        if not 1 <= int(layer) < self.layer_count:
            raise ValueError("layer must identify an existing hidden layer.")
        X = np.asarray(X, dtype=float)
        _, cache = self.forward(X)
        pre_activations = cache["pre_activations"]
        activations = cache["activations"]
        sensitivity = self._activation_jacobian(
            pre_activations[-1],
            activations[-1],
            self.activation_names[-1],
        )
        target_index = int(layer) - 1
        for current_index in range(self.layer_count - 1, target_index, -1):
            sensitivity = np.einsum(
                "noi,ji->noj", sensitivity, self.weights[current_index]
            )
            previous_index = current_index - 1
            if previous_index == target_index:
                return sensitivity
            sensitivity = self._activation_vjp(
                sensitivity,
                pre_activations[previous_index],
                activations[previous_index + 1],
                self.activation_names[previous_index],
            )
        raise RuntimeError("Could not trace the activation Jacobian.")

    def first_hidden_weight_jacobian(self, X: np.ndarray) -> np.ndarray:
        """Return dZ^(1)/dW^(1), flattened per sample as (N, H1, D*H1)."""
        if self.layer_count < 2:
            raise ValueError("A hidden layer is required for this Jacobian.")
        X = np.asarray(X, dtype=float)
        _, cache = self.forward(X)
        activation_jacobian = self._activation_jacobian(
            cache["pre_activations"][0],
            cache["activations"][1],
            self.activation_names[0],
        )
        jacobian = np.einsum("njk,ni->njik", activation_jacobian, X)
        return jacobian.reshape(
            X.shape[0], self.architecture[1], self.input_size * self.architecture[1]
        )

    def parameter_jacobians(self, X: np.ndarray) -> Dict[str, np.ndarray]:
        """Return each sample's output derivative with respect to every parameter."""
        X = np.asarray(X, dtype=float)
        _, cache = self.forward(X)
        layer_activations = cache["activations"]
        pre_activations = cache["pre_activations"]
        output_sensitivity = self._activation_jacobian(
            pre_activations[-1],
            layer_activations[-1],
            self.activation_names[-1],
        )
        result: Dict[str, np.ndarray] = {}
        for index in range(self.layer_count - 1, -1, -1):
            result[f"W{index + 1}"] = np.einsum(
                "noi,nj->noij",
                output_sensitivity,
                layer_activations[index],
            )
            result[f"b{index + 1}"] = output_sensitivity
            if index:
                upstream = np.einsum(
                    "noi,ji->noj",
                    output_sensitivity,
                    self.weights[index],
                )
                previous = index - 1
                output_sensitivity = self._activation_vjp(
                    upstream,
                    pre_activations[previous],
                    layer_activations[previous + 1],
                    self.activation_names[previous],
                )
        return result

    def evaluate(self, X: np.ndarray, y: np.ndarray) -> Dict[str, float]:
        predictions = self.predict(X)
        targets = self._prepare_targets(y, predictions.shape[0])
        if self.task_type != "regression":
            if self.task_type == "multiclass_classification":
                actual_labels = np.argmax(targets, axis=1)
                predicted_labels = np.argmax(predictions, axis=1)
                accuracy = float(np.mean(actual_labels == predicted_labels))
            else:
                actual_labels = targets >= 0.5
                predicted_labels = predictions >= 0.5
                accuracy = float(np.mean(np.all(actual_labels == predicted_labels, axis=1)))
            return {"loss": self._data_loss(predictions, targets), "accuracy": accuracy}

        residual = predictions - targets
        mse = float(np.mean(residual * residual))
        total = np.sum((targets - np.mean(targets, axis=0, keepdims=True)) ** 2, axis=0)
        unexplained = np.sum(residual * residual, axis=0)
        valid = total > 0
        r2 = float(np.mean(1.0 - unexplained[valid] / total[valid])) if np.any(valid) else 0.0
        return {
            "mse": mse,
            "rmse": float(np.sqrt(mse)),
            "mae": float(np.mean(np.abs(residual))),
            "r2": r2,
        }
