import numpy as np
import pandas as pd

from bishop_distributions import (
    gaussian_density,
    gaussian_mle,
    multivariate_gaussian_summary,
)
from coefficients import polynomial_training_experiment


def test_gaussian_mle_matches_sample_mean_and_variance():
    values = np.array([1.0, 2.0, 3.0, 4.0])
    result = gaussian_mle(values)
    assert result["mu"] == 2.5
    assert result["sigma2"] == 1.25
    assert result["n"] == 4


def test_gaussian_density_is_normalized_approximately():
    grid = np.linspace(-5.0, 5.0, 10001)
    density = gaussian_density(grid, mu=0.0, sigma2=1.0)
    integral = np.trapezoid(density, grid)
    assert abs(integral - 1.0) < 1e-3


def test_multivariate_summary_reports_mean_and_covariance():
    frame = pd.DataFrame({
        "Rooms": [1.0, 2.0, 3.0],
        "Price": [100.0, 200.0, 300.0],
    })
    result = multivariate_gaussian_summary(frame, ["Rooms", "Price"])
    assert result["n"] == 3
    assert result["mean"] == [2.0, 200.0]
    np.testing.assert_allclose(
        result["covariance"],
        frame[["Rooms", "Price"]].cov().to_numpy(),
    )


def test_polynomial_experiment_has_training_and_test_mse():
    frame = pd.DataFrame({
        "Rooms": [1.0, 2.0, 3.0, 4.0, 5.0, 6.0],
        "Price": [100.0, 180.0, 260.0, 340.0, 420.0, 500.0],
    })
    result = polynomial_training_experiment(
        frame,
        feature="Rooms",
        degree=1,
        seed=7,
    )
    assert result["train_count"] + result["test_count"] == 6
    assert result["training_mse"] >= 0
    assert result["test_mse"] >= 0
    assert len(result["curve"]) == 200
