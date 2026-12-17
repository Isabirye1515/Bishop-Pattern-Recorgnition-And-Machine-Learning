"""Training-only feature and target preprocessing for Melbourne regression."""

from __future__ import annotations

from typing import Iterable, Sequence, Tuple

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
    def __init__(
        self,
        feature_names: Iterable[str],
        target_names: str | Iterable[str] = "Price",
    ) -> None:
        self.feature_names = list(feature_names)
        self.target_names = (
            [target_names] if isinstance(target_names, str) else list(target_names)
        )
        if not self.target_names:
            raise ValueError("At least one target name is required.")
        self.feature_means: np.ndarray | None = None
        self.feature_stds: np.ndarray | None = None
        self.target_mean: float | np.ndarray = 0.0
        self.target_std: float | np.ndarray = 1.0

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
        target_frame = frame[self.target_names].apply(pd.to_numeric, errors="coerce")
        target_frame = target_frame.replace([np.inf, -np.inf], np.nan)
        target_frame = target_frame.fillna(target_frame.median()).fillna(0.0)
        target = target_frame.to_numpy(dtype=float)
        means = np.mean(target, axis=0)
        stds = np.std(target, axis=0)
        stds = np.where(np.isfinite(stds) & (stds > 1e-12), stds, 1.0)
        if len(self.target_names) == 1:
            self.target_mean = float(means[0])
            self.target_std = float(stds[0])
        else:
            self.target_mean = means
            self.target_std = stds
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

    def transform_target(self, target: Iterable[float] | np.ndarray) -> np.ndarray:
        values = np.asarray(target, dtype=float)
        if values.ndim == 1:
            values = values.reshape(-1, 1)
        if values.ndim != 2 or values.shape[1] != len(self.target_names):
            raise ValueError(
                f"Targets must have shape (N, {len(self.target_names)}); "
                f"received {values.shape}."
            )
        return (values - self.target_mean) / self.target_std

    def inverse_transform_target(
        self, target: Iterable[float] | np.ndarray
    ) -> np.ndarray:
        values = np.asarray(target, dtype=float)
        if values.ndim == 1:
            values = values.reshape(-1, 1)
        if values.ndim != 2 or values.shape[1] != len(self.target_names):
            raise ValueError(
                f"Targets must have shape (N, {len(self.target_names)}); "
                f"received {values.shape}."
            )
        restored = values * self.target_std + self.target_mean
        return restored.reshape(-1) if len(self.target_names) == 1 else restored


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
