
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import PolynomialFeatures


def multivariate_polynomial_fit(
    data: pd.DataFrame,
    features: list[str],
    degree: int,
    fixed_values: dict[str, float] | None = None,
    slice_value: float | None = None,
):
    """Fit a multivariate polynomial and return a slice over the first input."""
    if not 2 <= len(features) <= 5 or len(set(features)) != len(features):
        raise ValueError("Select between two and five different input features.")
    if "Price" in features:
        raise ValueError("Price is the target and cannot be an input feature.")
    if not 1 <= degree <= 5:
        raise ValueError("Degree must be between 1 and 5.")

    missing = [feature for feature in [*features, "Price"] if feature not in data.columns]
    if missing:
        raise ValueError(f"Unknown feature(s): {', '.join(missing)}")

    subset = data[[*features, "Price"]].apply(
        pd.to_numeric, errors="coerce"
    ).dropna()
    if len(subset) < 3:
        raise ValueError("At least three complete observations are required.")

    X = subset[features].to_numpy(dtype=float)
    y = subset["Price"].to_numpy(dtype=float)
    feature_means = X.mean(axis=0)
    feature_scales = X.std(axis=0)
    if np.any(feature_scales == 0):
        raise ValueError("Every input feature must vary across observations.")
    standardized_X = (X - feature_means) / feature_scales
    polynomial = PolynomialFeatures(degree=degree, include_bias=False)
    transformed = polynomial.fit_transform(standardized_X)
    model = LinearRegression().fit(transformed, y)

    fixed_values = fixed_values or {}
    unexpected_features = set(fixed_values) - set(features[1:])
    if unexpected_features:
        raise ValueError(
            "Fixed values can only be provided for non-plotted input features."
        )
    resolved_fixed_values = {}
    for index, input_feature in enumerate(features[1:], start=1):
        raw_value = fixed_values.get(input_feature)
        if raw_value is None and index == 1:
            raw_value = slice_value
        value = (
            float(subset[input_feature].median())
            if raw_value is None
            else float(raw_value)
        )
        if not np.isfinite(value):
            raise ValueError(f"The fixed value for {input_feature} must be finite.")
        resolved_fixed_values[input_feature] = value

    x_grid = np.linspace(
        float(subset[features[0]].min()),
        float(subset[features[0]].max()),
        150,
    )
    curve_X = np.tile(feature_means, (len(x_grid), 1))
    curve_X[:, 0] = x_grid
    for index, input_feature in enumerate(features[1:], start=1):
        curve_X[:, index] = resolved_fixed_values[input_feature]
    curve_y = model.predict(
        polynomial.transform((curve_X - feature_means) / feature_scales)
    )
    sample_indexes = np.linspace(
        0, len(subset) - 1, min(len(subset), 300), dtype=int
    )

    return {
        "features": features,
        "degree": degree,
        "slice_value": resolved_fixed_values[features[1]],
        "fixed_values": resolved_fixed_values,
        "feature_means": [float(value) for value in feature_means],
        "feature_scales": [float(value) for value in feature_scales],
        "feature_names": polynomial.get_feature_names_out(
            [f"z({feature})" for feature in features]
        ).tolist(),
        "coefficients": [float(value) for value in model.coef_],
        "intercept": float(model.intercept_),
        "n": int(len(subset)),
        "points": [
            {
                "x": float(X[index, 0]),
                "price": float(y[index]),
                "slice_feature": float(X[index, 1]),
            }
            for index in sample_indexes
        ],
        "curvePoints": [
            {"x": float(x), "price": float(price)}
            for x, price in zip(x_grid, curve_y)
        ],
    }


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
