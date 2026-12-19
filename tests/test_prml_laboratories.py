import numpy as np
import pandas as pd

from bishop_distributions import (
    distribution_curve,
    gaussian_density,
    gaussian_mle,
    multivariate_gaussian_summary,
)
from coefficients import multivariate_polynomial_fit, polynomial_training_experiment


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
        np.cov(frame[["Rooms", "Price"]].to_numpy(), rowvar=False, bias=True),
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


def test_two_feature_polynomial_fit_recovers_surface_slice():
    x_values, y_values = np.meshgrid(np.linspace(-2, 2, 5), np.linspace(-1, 3, 5))
    x = x_values.ravel()
    y = y_values.ravel()
    frame = pd.DataFrame({
        "Rooms": x,
        "Distance": y,
        "Price": 10 + 2 * x + 3 * y + 0.5 * x**2 + 0.25 * x * y + 0.75 * y**2,
    })

    result = multivariate_polynomial_fit(
        frame, ["Rooms", "Distance"], degree=2, slice_value=1.5
    )

    assert result["features"] == ["Rooms", "Distance"]
    assert result["slice_value"] == 1.5
    assert len(result["curvePoints"]) == 150
    observed = min(result["curvePoints"], key=lambda point: abs(point["x"] - 0.5))
    expected = (
        10 + 2 * observed["x"] + 3 * 1.5 + 0.5 * observed["x"]**2
        + 0.25 * observed["x"] * 1.5 + 0.75 * 1.5**2
    )
    assert abs(observed["price"] - expected) < 1e-8


def test_polynomial_fit_supports_three_inputs_with_user_fixed_values():
    rooms, distance, bathrooms = np.meshgrid(
        np.linspace(1, 5, 5),
        np.linspace(1, 5, 5),
        np.linspace(1, 3, 3),
    )
    rooms = rooms.ravel()
    distance = distance.ravel()
    bathrooms = bathrooms.ravel()
    price = 7 + 2 * rooms + 3 * distance - bathrooms + rooms * bathrooms
    frame = pd.DataFrame({
        "Rooms": rooms,
        "Distance": distance,
        "Bathroom": bathrooms,
        "Price": price,
    })

    result = multivariate_polynomial_fit(
        frame,
        ["Rooms", "Distance", "Bathroom"],
        degree=2,
        fixed_values={"Distance": 2.5, "Bathroom": 2},
    )

    observed = min(result["curvePoints"], key=lambda point: abs(point["x"] - 3))
    expected = 7 + 2 * observed["x"] + 3 * 2.5 - 2 + observed["x"] * 2
    assert result["fixed_values"] == {"Distance": 2.5, "Bathroom": 2}
    assert abs(observed["price"] - expected) < 1e-8


def test_distribution_families_return_probability_masses_and_dirichlet_curves():
    poisson_curve = distribution_curve("poisson", {"rate": 4}, points=100)
    assert poisson_curve["kind"] == "discrete"
    assert abs(sum(point["density"] for point in poisson_curve["data"]) - 1) < 0.002

    dirichlet_curve = distribution_curve(
        "dirichlet", {"alpha": [2, 3, 4]}, points=50
    )
    assert dirichlet_curve["series"] == ["component_1", "component_2", "component_3"]
    assert len(dirichlet_curve["data"]) == 50
    assert all(point["component_2"] >= 0 for point in dirichlet_curve["data"])
