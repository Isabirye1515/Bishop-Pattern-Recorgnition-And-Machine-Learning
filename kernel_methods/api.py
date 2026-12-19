"""Kernel-methods studio APIs for retail-data experiments."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from flask import Blueprint, jsonify, request
from sklearn.gaussian_process import GaussianProcessClassifier, GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, ConstantKernel
from sklearn.kernel_ridge import KernelRidge
from sklearn.metrics import (
    accuracy_score,
    mean_squared_error,
    r2_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC, SVR


def _line_segment_for_level(a, b, offset, level, x_bounds, y_bounds):
    candidates = []
    tolerance = 1e-9

    def add_point(x, y):
        if (
            x_bounds[0] - tolerance <= x <= x_bounds[1] + tolerance
            and y_bounds[0] - tolerance <= y <= y_bounds[1] + tolerance
            and not any(np.allclose((x, y), point, atol=tolerance) for point in candidates)
        ):
            candidates.append((float(x), float(y)))

    if abs(b) > tolerance:
        for x in x_bounds:
            add_point(x, (level - offset - a * x) / b)
    if abs(a) > tolerance:
        for y in y_bounds:
            add_point((level - offset - b * y) / a, y)

    if len(candidates) < 2:
        return None

    start, end = candidates[:2]
    return {
        "start": {"x": start[0], "y": start[1]},
        "end": {"x": end[0], "y": end[1]},
    }


def create_kernel_methods_blueprint(dataset_path: Path) -> Blueprint:
    blueprint = Blueprint("kernel_methods", __name__, url_prefix="/api/kernel-methods")
    frame = pd.read_csv(dataset_path)
    numeric = [
        name for name in frame.columns
        if pd.api.types.is_numeric_dtype(frame[name])
        and name not in {"Transaction ID"}
    ]
    categorical = [
        name for name in frame.columns
        if not pd.api.types.is_numeric_dtype(frame[name])
        and name not in {"Date", "Customer ID"}
    ]

    @blueprint.get("/options")
    def options():
        targets = [name for name in numeric if name not in {"Transaction ID"}]
        return jsonify({
            "numeric_features": numeric,
            "categorical_targets": categorical,
            "numeric_targets": targets,
            "default_features": [name for name in ["Age", "Quantity", "Price per Unit"] if name in numeric],
            "default_target": "Total Amount" if "Total Amount" in numeric else (targets[0] if targets else None),
            "rows": len(frame),
        })

    @blueprint.post("/train")
    def train():
        payload = request.get_json(silent=True) or {}
        features = payload.get("features")
        target = payload.get("target")
        task = payload.get("task", "regression")
        method = payload.get("method", "svc" if task == "classification" else "svr")
        kernel = payload.get("kernel", "rbf")
        if not isinstance(features, list) or not features:
            return jsonify({"error": "Select at least one input feature."}), 400
        if target not in frame.columns or any(name not in frame.columns for name in features):
            return jsonify({"error": "Selected features or target are not in the retail dataset."}), 400

        rows = frame[[*features, target]].copy()
        for name in [*features, target]:
            if name in categorical:
                rows[name] = rows[name].astype(str)
            else:
                rows[name] = pd.to_numeric(rows[name], errors="coerce")
        rows = rows.dropna()
        if len(rows) < 20:
            return jsonify({"error": "At least 20 complete retail rows are required."}), 400

        X_frame = rows[features].copy()
        for name in features:
            if X_frame[name].dtype == object:
                X_frame[name] = pd.Categorical(X_frame[name]).codes
        X = X_frame.apply(pd.to_numeric, errors="coerce").to_numpy(dtype=float)
        y_raw = rows[target]

        if task == "classification":
            y_frame = y_raw
            if pd.api.types.is_numeric_dtype(y_frame):
                bins = int(payload.get("bins", 3))
                bins = max(2, min(bins, 10))
                y = pd.qcut(y_frame.astype(float), q=bins, labels=False, duplicates="drop").to_numpy()
                target_labels = [f"bin {i}" for i in range(bins)]
            else:
                y = y_frame.astype(str).to_numpy()
                target_labels = sorted(set(y.tolist()))
        else:
            y = pd.to_numeric(y_raw, errors="coerce").to_numpy(dtype=float)
            target_labels = []

        limit = int(payload.get("max_rows", 3000))
        limit = max(20, min(limit, len(X)))
        indices = np.arange(len(X))
        if len(indices) > limit:
            indices = np.random.default_rng(int(payload.get("seed", 42))).choice(indices, size=limit, replace=False)
        X, y = X[indices], y[indices]

        test_fraction = float(payload.get("test_fraction", 0.25))
        test_fraction = max(0.1, min(test_fraction, 0.5))
        try:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_fraction, random_state=int(payload.get("seed", 42)),
                stratify=y if task == "classification" and len(set(y.tolist())) > 1 else None,
            )
        except ValueError:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_fraction, random_state=int(payload.get("seed", 42)),
            )

        X_train_raw = X_train.copy()
        scaler = StandardScaler()
        X_train = scaler.fit_transform(X_train)
        X_test = scaler.transform(X_test)

        C = float(payload.get("C", 1.0))
        gamma = payload.get("gamma", "scale")
        degree = int(payload.get("degree", 3))
        coef0 = float(payload.get("coef0", 0.0))
        epsilon = float(payload.get("epsilon", 0.1))

        try:
            if method == "svc":
                model = SVC(C=C, kernel=kernel, gamma=gamma, degree=degree, coef0=coef0)
            elif method == "svr":
                model = SVR(C=C, kernel=kernel, gamma=gamma, degree=degree, coef0=coef0, epsilon=epsilon)
            elif method == "kernel_ridge":
                model = KernelRidge(alpha=1.0 / max(C, 1e-6), kernel=kernel, gamma=None if gamma == "scale" else gamma, degree=degree, coef0=coef0)
            elif method == "gaussian_process":
                gp_kernel = ConstantKernel(1.0, (1e-3, 1e3)) * RBF(length_scale=1.0)
                model = GaussianProcessClassifier(kernel=gp_kernel) if task == "classification" else GaussianProcessRegressor(kernel=gp_kernel)
            else:
                return jsonify({"error": "Unknown kernel method."}), 400
            model.fit(X_train, y_train)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        prediction = model.predict(X_test)
        if task == "classification":
            metrics = {"accuracy": float(accuracy_score(y_test, prediction))}
            classes = [str(value) for value in getattr(model, "classes_", sorted(set(y.tolist())))]
        else:
            metrics = {
                "rmse": float(np.sqrt(mean_squared_error(y_test, prediction))),
                "r2": float(r2_score(y_test, prediction)),
            }
            classes = []

        support_indices = getattr(model, "support_", None)
        support_vectors = getattr(model, "support_vectors_", None)
        support_values = None
        if support_vectors is not None:
            support_values = scaler.inverse_transform(support_vectors[:200]).tolist()

        margin_plot = None
        if (
            task == "classification"
            and method == "svc"
            and kernel == "linear"
            and X_train_raw.shape[1] == 2
            and len(model.classes_) == 2
        ):
            def class_label(value):
                if target in numeric:
                    bin_index = int(value)
                    if 0 <= bin_index < len(target_labels):
                        return target_labels[bin_index]
                    return f"bin {bin_index}"
                return str(value)

            def padded_bounds(values):
                low = float(np.min(values))
                high = float(np.max(values))
                padding = max((high - low) * 0.05, 1e-6)
                return [low - padding, high + padding]

            x_bounds = padded_bounds(X_train_raw[:, 0])
            y_bounds = padded_bounds(X_train_raw[:, 1])
            weights = model.coef_[0]
            a = float(weights[0] / scaler.scale_[0])
            b = float(weights[1] / scaler.scale_[1])
            offset = float(
                model.intercept_[0]
                - a * scaler.mean_[0]
                - b * scaler.mean_[1]
            )
            lines = []
            for level, label in (
                (-1.0, "Negative margin (-1)"),
                (0.0, "Decision boundary"),
                (1.0, "Positive margin (+1)"),
            ):
                segment = _line_segment_for_level(
                    a, b, offset, level, x_bounds, y_bounds
                )
                if segment is not None:
                    lines.append({"level": level, "label": label, **segment})

            if any(line["level"] == 0 for line in lines):
                margin_plot = {
                    "x_feature": features[0],
                    "y_feature": features[1],
                    "x_bounds": x_bounds,
                    "y_bounds": y_bounds,
                    "classes": [class_label(value) for value in model.classes_],
                    "observations": [
                        {
                            "x": float(vector[0]),
                            "y": float(vector[1]),
                            "class_name": class_label(y_train[index]),
                        }
                        for index, vector in enumerate(X_train_raw)
                    ],
                    "support_vectors": [
                        {
                            "x": float(X_train_raw[index, 0]),
                            "y": float(X_train_raw[index, 1]),
                            "class_name": class_label(y_train[index]),
                        }
                        for index in support_indices[:200]
                    ],
                    "lines": lines,
                }

        return jsonify({
            "method": method,
            "kernel": kernel,
            "task": task,
            "features": features,
            "target": target,
            "training_rows": len(X_train),
            "test_rows": len(X_test),
            "metrics": metrics,
            "classes": classes,
            "target_labels": target_labels,
            "support_vector_count": int(len(support_indices)) if support_indices is not None else None,
            "support_vectors": support_values,
            "support_vector_limit": 200,
            "margin_plot": margin_plot,
            "parameters": {
                "C": C,
                "gamma": gamma,
                "degree": degree,
                "coef0": coef0,
                "epsilon": epsilon,
            },
        })

    return blueprint
