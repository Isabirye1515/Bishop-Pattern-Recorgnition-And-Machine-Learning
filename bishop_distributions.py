import numpy as np
import pandas as pd


def gaussian_mle(values):
    """Maximum-likelihood estimates for a univariate Gaussian."""
    array = np.asarray(values, dtype=float).reshape(-1)
    array = array[np.isfinite(array)]
    if array.size < 2:
        raise ValueError("At least two finite observations are required.")

    mu = float(np.mean(array))
    sigma2 = float(np.mean((array - mu) ** 2))
    if sigma2 <= 0:
        raise ValueError("The observations must have positive variance.")

    return {"mu": mu, "sigma2": sigma2, "n": int(array.size)}


def gaussian_density(values, mu, sigma2):
    """Evaluate the univariate Gaussian density at grid values."""
    sigma2 = float(sigma2)
    if sigma2 <= 0:
        raise ValueError("sigma2 must be positive.")

    grid = np.asarray(values, dtype=float)
    density = (
        1.0 / np.sqrt(2.0 * np.pi * sigma2)
        * np.exp(-((grid - float(mu)) ** 2) / (2.0 * sigma2))
    )
    return density


def multivariate_gaussian_summary(data, features):
    """Maximum-likelihood mean and covariance summary for complete observations."""
    if not isinstance(features, list) or not features:
        raise ValueError("Select at least one feature.")
    missing = [feature for feature in features if feature not in data.columns]
    if missing:
        raise ValueError(f"Unknown features: {missing}")

    frame = data[features].apply(pd.to_numeric, errors="coerce").dropna()
    if len(frame) < 2:
        raise ValueError("At least two complete observations are required.")

    mean = frame.mean().to_numpy(dtype=float)
    covariance = frame.cov().to_numpy(dtype=float)
    return {
        "features": features,
        "n": int(len(frame)),
        "mean": [float(value) for value in mean],
        "covariance": covariance.tolist(),
    }
