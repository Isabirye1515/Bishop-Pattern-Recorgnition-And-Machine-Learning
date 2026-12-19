import numpy as np
import pandas as pd
from scipy.stats import beta as beta_distribution
from scipy.stats import binom, gamma as gamma_distribution
from scipy.stats import norm, poisson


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
    centered = frame.to_numpy(dtype=float) - mean
    covariance = centered.T @ centered / len(frame)
    return {
        "features": features,
        "n": int(len(frame)),
        "mean": [float(value) for value in mean],
        "covariance": covariance.tolist(),
    }


def distribution_curve(family, parameters, points=200):
    """Return a univariate density/mass curve or Dirichlet marginal curves."""
    if not 20 <= points <= 500:
        raise ValueError("Points must be between 20 and 500.")

    def positive(name):
        value = float(parameters.get(name, 0))
        if not np.isfinite(value) or value <= 0 or value > 1e6:
            raise ValueError(f"{name} must be greater than zero and at most 1,000,000.")
        return value

    def probability(name):
        value = float(parameters.get(name, -1))
        if not np.isfinite(value) or not 0 <= value <= 1:
            raise ValueError(f"{name} must be between 0 and 1.")
        return value

    if family == "gaussian":
        mu = float(parameters.get("mu", 0))
        sigma = positive("sigma")
        if not np.isfinite(mu) or abs(mu) > 1e12:
            raise ValueError("mu must be finite and between -1,000,000,000,000 and 1,000,000,000,000.")
        x = np.linspace(mu - 4 * sigma, mu + 4 * sigma, points)
        return {
            "kind": "continuous",
            "data": [{"x": float(v), "density": float(norm.pdf(v, mu, sigma))} for v in x],
            "series": ["density"],
        }

    if family == "gamma":
        shape = positive("shape")
        scale = positive("scale")
        upper = float(gamma_distribution.ppf(0.995, a=shape, scale=scale))
        if not np.isfinite(upper):
            raise ValueError("The selected Gamma parameters are too large to plot.")
        x = np.linspace(max(upper * 1e-6, 1e-8), upper, points)
        return {
            "kind": "continuous",
            "data": [{"x": float(v), "density": float(gamma_distribution.pdf(v, a=shape, scale=scale))} for v in x],
            "series": ["density"],
        }

    if family == "beta":
        alpha = positive("alpha")
        beta = positive("beta")
        x = np.linspace(0.001, 0.999, points)
        return {
            "kind": "continuous",
            "data": [{"x": float(v), "density": float(beta_distribution.pdf(v, alpha, beta))} for v in x],
            "series": ["density"],
        }

    if family == "poisson":
        rate = positive("rate")
        if rate > 1000:
            raise ValueError("rate must be at most 1,000 for a readable discrete plot.")
        upper = max(1, int(poisson.ppf(0.999, rate)))
        x = np.arange(0, upper + 1)
        return {
            "kind": "discrete",
            "data": [{"x": int(v), "density": float(poisson.pmf(v, rate))} for v in x],
            "series": ["density"],
        }

    if family == "binomial":
        trials = int(parameters.get("trials", 0))
        if trials < 1 or trials > 500:
            raise ValueError("trials must be an integer between 1 and 500.")
        success_probability = probability("probability")
        x = np.arange(0, trials + 1)
        return {
            "kind": "discrete",
            "data": [{"x": int(v), "density": float(binom.pmf(v, trials, success_probability))} for v in x],
            "series": ["density"],
        }

    if family == "bernoulli":
        success_probability = probability("probability")
        return {
            "kind": "discrete",
            "data": [
                {"x": 0, "density": float(1 - success_probability)},
                {"x": 1, "density": success_probability},
            ],
            "series": ["density"],
        }

    if family == "dirichlet":
        alpha = np.asarray(parameters.get("alpha", []), dtype=float)
        if (
            alpha.ndim != 1
            or alpha.size < 2
            or not np.isfinite(alpha).all()
            or np.any(alpha <= 0)
            or np.any(alpha > 1e6)
            or not np.isfinite(alpha.sum())
        ):
            raise ValueError("Dirichlet alpha must contain at least two values between 0 and 1,000,000.")
        x = np.linspace(0.001, 0.999, points)
        data = []
        for value in x:
            row = {"x": float(value)}
            for index, component_alpha in enumerate(alpha):
                other_alpha = float(alpha.sum() - component_alpha)
                row[f"component_{index + 1}"] = float(
                    beta_distribution.pdf(value, component_alpha, other_alpha)
                )
            data.append(row)
        series = [f"component_{index + 1}" for index in range(alpha.size)]
        return {"kind": "continuous", "data": data, "series": series}

    raise ValueError("Choose Gaussian, Gamma, Beta, Poisson, Binomial, Bernoulli, or Dirichlet.")
