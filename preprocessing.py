"""Training-only feature and target preprocessing for Melbourne regression."""

from __future__ import annotations

from typing import Iterable

import numpy as np
import pandas as pd


DEFAULT_FEATURES = [
    "Rooms",
    "Distance",
    "Bedroom2",
    "Bathroom",
    "Car",
    "Landsize",
    "BuildingArea",
    "YearBuilt",
    "Propertycount",
]


class StandardPreprocessor:
    def __init__(self, feature_names: Iterable[str]) -> None:
        self.feature_names = list(feature_names)
        self.feature_means: np.ndarray | None = None
        self.feature_stds: np.ndarray | None = None
        self.target_mean = 0.0
        self.target_std = 1.0

    def fit(self, frame: pd.DataFrame) -> "StandardPreprocessor":
        X = frame[self.feature_names].apply(pd.to_numeric, errors="coerce")
        X = X.fillna(X.median())
        X = X.replace([np.inf, -np.inf], np.nan).fillna(0.0)
        values = X.to_numpy(dtype=float)
        self.feature_means = np.mean(values, axis=0)
        self.feature_stds = np.std(values, axis=0)
        self.feature_stds = np.where(
            np.isfinite(self.feature_stds) & (self.feature_stds > 1e-12),
            self.feature_stds,
            1.0,
        )
        target = pd.to_numeric(frame["Price"], errors="coerce").to_numpy(dtype=float)
        target = target[np.isfinite(target)]
        self.target_mean = float(np.mean(target))
        std = float(np.std(target))
        self.target_std = std if np.isfinite(std) and std > 1e-12 else 1.0
        return self

    def transform_features(self, frame: pd.DataFrame) -> np.ndarray:
        if self.feature_means is None or self.feature_stds is None:
            raise RuntimeError("Preprocessor has not been fit.")
        X = frame[self.feature_names].apply(pd.to_numeric, errors="coerce")
        X = X.fillna(pd.Series(self.feature_means, index=self.feature_names))
        X = X.replace([np.inf, -np.inf], np.nan).fillna(
            pd.Series(self.feature_means, index=self.feature_names)
        )
        values = X.to_numpy(dtype=float)
        return (values - self.feature_means) / self.feature_stds

    def transform_target(self, target: Iterable[float]) -> np.ndarray:
        values = np.asarray(list(target), dtype=float).reshape(-1, 1)
        return (values - self.target_mean) / self.target_std

    def inverse_transform_target(self, target: Iterable[float]) -> np.ndarray:
        values = np.asarray(list(target), dtype=float).reshape(-1)
        return values * self.target_std + self.target_mean


def train_validation_test_split(
    X: np.ndarray,
    y: np.ndarray,
    random_seed: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    rng = np.random.default_rng(random_seed)
    indices = rng.permutation(len(X))
    n = len(indices)
    train_end = int(0.70 * n)
    validation_end = int(0.85 * n)
    train = indices[:train_end]
    validation = indices[train_end:validation_end]
    test = indices[validation_end:]
    return X[train], X[validation], X[test], y[train], y[validation], y[test]
