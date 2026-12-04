
import numpy as np
import pandas as pd


def polynomial_fit(
    data: pd.DataFrame,
    feature: str,
    degree: int
):
    if feature not in data.columns:
        raise ValueError(f"Unknown feature: {feature}")

    if degree < 0 or degree > 10:
        raise ValueError("Degree must be between 0 and 10")


    subset = data[[feature, "Price"]].dropna()

    x = subset[feature].to_numpy(dtype=float)
    y = subset["Price"].to_numpy(dtype=float)

    if len(x) <= degree:
        raise ValueError(
            "Not enough data points for this polynomial degree"
        )


    coefficients = np.polyfit(x, y, degree)

    polynomial = np.poly1d(coefficients)

    # Generate points for smooth polynomial curve
    x_curve = np.linspace(x.min(), x.max(), 200)
    y_curve = polynomial(x_curve)


    observations = [
        {
            "x": float(x_value),
            "price": float(y_value)
        }
        for x_value, y_value in zip(x, y)
    ]


    averages = (
        subset
        .groupby(feature, as_index=False)["Price"]
        .mean()
        .sort_values(feature)
    )

    average_points = [
        {
            "x": float(row[feature]),
            "price": float(row["Price"])
        }
        for _, row in averages.iterrows()
    ]


    curve = [
        {
            "x": float(x_value),
            "price": float(y_value)
        }
        for x_value, y_value in zip(x_curve, y_curve)
    ]


    return {
        "feature": feature,
        "degree": degree,
        "coefficients": coefficients.tolist(),

        "points": observations,

        "averagePoints": average_points,

        "curvePoints": curve,
    }


def polynomial_training_experiment(
    data: pd.DataFrame,
    feature: str,
    degree: int,
    seed: int = 42,
    train_fraction: float = 0.7,
):
    """Fit polynomial models on a reproducible training split."""
    if feature not in data.columns:
        raise ValueError(f"Unknown feature: {feature}")
    if degree < 0 or degree > 10:
        raise ValueError("Degree must be between 0 and 10")
    if not 0.0 < train_fraction < 1.0:
        raise ValueError("train_fraction must be between 0 and 1")

    subset = data[[feature, "Price"]].dropna().copy()
    if len(subset) <= degree:
        raise ValueError("Not enough data points for this polynomial degree")

    rng = np.random.default_rng(seed)
    indices = rng.permutation(len(subset))
    train_count = int(len(subset) * train_fraction)
    train = subset.iloc[indices[:train_count]]
    test = subset.iloc[indices[train_count:]]

    x_train = train[feature].to_numpy(dtype=float)
    y_train = train["Price"].to_numpy(dtype=float)
    x_test = test[feature].to_numpy(dtype=float)
    y_test = test["Price"].to_numpy(dtype=float)

    coefficients = np.polyfit(x_train, y_train, degree)
    model = np.poly1d(coefficients)

    def mean_error(x, y):
        residual = model(x) - y
        return float(np.mean(residual * residual))

    x_min = float(subset[feature].min())
    x_max = float(subset[feature].max())
    x_curve = np.linspace(x_min, x_max, 200)

    return {
        "feature": feature,
        "degree": degree,
        "coefficients": coefficients.tolist(),
        "training_mse": mean_error(x_train, y_train),
        "test_mse": mean_error(x_test, y_test),
        "train_count": int(len(train)),
        "test_count": int(len(test)),
        "curve": [
            {"x": float(x), "price": float(y)}
            for x, y in zip(x_curve, model(x_curve))
        ],
        "training_points": [
            {"x": float(x), "price": float(y)}
            for x, y in zip(x_train, y_train)
        ],
        "test_points": [
            {"x": float(x), "price": float(y)}
            for x, y in zip(x_test, y_test)
        ],
    }
