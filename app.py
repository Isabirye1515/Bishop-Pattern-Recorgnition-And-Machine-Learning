from flask import Flask, json, jsonify, request
import pandas as pd
from binomial import bernoulli_bayes_curves, discrete_distribution
from guassian import (
    categorical_marginal_distribution,
    conditional_feature_distribution,
    marginal_density,
    is_discrete_feature,
    discrete_marginal_distribution,
    conditional_density,
)
from multinomial import multinomial_distribution
from coefficients import polynomial_fit, polynomial_training_experiment
from bishop_distributions import gaussian_mle, multivariate_gaussian_summary
from bishop_neural_network import BishopNeuralNetwork
from hessian import analyze_hessian, numerical_hessian
from preprocessing import StandardPreprocessor
from mixture_density_network import BishopMixtureDensityNetwork
from pathlib import Path
import numpy as np

app = Flask(__name__)

data = pd.read_csv(Path(__file__).resolve().parent / "melb_data.csv")
info = data[0:200]

CHAPTER5_FEATURES = [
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
chapter5_state = {
    "model": None,
    "preprocessor": None,
    "features": [],
}


@app.route("/api/distribution")
def distribution_api():

    feature = request.args.get(
        "feature",
        "Rooms"
    )

    try:

        result = discrete_distribution(
            data=data,
            feature=feature
        )

        return jsonify(result)

    except ValueError as error:

        return jsonify({
            "error": str(error)
        }), 400


@app.route("/api/bernoulli-bayes")
def bernoulli_bayes_api():

    # Pull every parameter from the query string — nothing is defaulted.
    raw_alpha = request.args.get("prior_alpha")
    raw_beta = request.args.get("prior_beta")

    if raw_alpha is None or raw_beta is None:
        return jsonify({
            "error": "prior_alpha and prior_beta are required "
                     "(e.g. /api/bernoulli-bayes?prior_alpha=2&prior_beta=5)"
        }), 400

    try:
        prior_alpha = float(raw_alpha)
        prior_beta = float(raw_beta)
    except ValueError:
        return jsonify({
            "error": "prior_alpha and prior_beta must be numbers"
        }), 400

    price_feature = request.args.get("price_feature", "Price")
    points = int(request.args.get("points", 100))

    try:
        result = bernoulli_bayes_curves(
            data=data,
            prior_alpha=prior_alpha,
            prior_beta=prior_beta,
            price_feature=price_feature,
            points=points
        )
        return jsonify(result)

    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.route("/api/polynomial-fit")
def polynomial_fit_api():

    feature = request.args.get("feature", "Rooms")
    degree = int(request.args.get("degree", 1))

    try:
        result = polynomial_fit(
            data=data,
            feature=feature,
            degree=degree
        )

        return jsonify(result)

    except ValueError as error:
        return jsonify({
            "error": str(error)
        }), 400


@app.post("/api/chapter1/experiment")
def chapter1_experiment_api():
    payload = request.get_json(silent=True) or {}
    feature = str(payload.get("feature", "Rooms"))
    degree = int(payload.get("degree", 1))
    seed = int(payload.get("seed", 42))
    train_fraction = float(payload.get("train_fraction", 0.7))
    try:
        result = polynomial_training_experiment(
            data=data,
            feature=feature,
            degree=degree,
            seed=seed,
            train_fraction=train_fraction,
        )
        result["chapter"] = 1
        result["experiment"] = "polynomial_generalization"
        return jsonify(result)
    except (ValueError, TypeError) as error:
        return jsonify({"error": str(error), "chapter": 1}), 400


@app.post("/api/chapter2/gaussian-mle")
def chapter2_gaussian_mle_api():
    payload = request.get_json(silent=True) or {}
    feature = str(payload.get("feature", "Rooms"))
    if feature not in data.columns:
        return jsonify({"error": f"Unknown feature: {feature}", "chapter": 2}), 400
    try:
        values = pd.to_numeric(data[feature], errors="coerce").dropna()
        result = gaussian_mle(values)
        result.update({"chapter": 2, "experiment": "gaussian_mle", "feature": feature})
        return jsonify(result)
    except (ValueError, TypeError) as error:
        return jsonify({"error": str(error), "chapter": 2}), 400


@app.post("/api/chapter2/multivariate-gaussian")
def chapter2_multivariate_gaussian_api():
    payload = request.get_json(silent=True) or {}
    features = payload.get("features", ["Rooms", "Price"])
    try:
        result = multivariate_gaussian_summary(data, features)
        result.update({"chapter": 2, "experiment": "multivariate_gaussian"})
        return jsonify(result)
    except (ValueError, TypeError) as error:
        return jsonify({"error": str(error), "chapter": 2}), 400


@app.route("/api/multinomial")
def multinomial_api():
    feature = request.args.get("feature", "Type")
    try:
        result = multinomial_distribution(data, feature)
        return jsonify(result)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    

@app.get("/api/distribution/features")
def distribution_features_api():
    features = []

    for feature in data.columns:
        series = data[feature].dropna()
        numeric = pd.api.types.is_numeric_dtype(data[feature])
        discrete = is_discrete_feature(data, feature)

        if discrete:
            if numeric:
                values = sorted(
                    pd.to_numeric(series, errors="coerce")
                    .dropna().unique().tolist()
                )
            else:
                values = (
                    series.astype(str)
                    .value_counts()
                    .index.tolist()
                )

            # Avoid sending an excessively large list to React.
            values = values[:100]
        else:
            values = []

        features.append({
            "name": feature,
            "numeric": bool(numeric),
            "kind": "discrete" if discrete else "continuous",
            "values": values,
        })

    return jsonify({"features": features})


@app.get("/api/distribution/marginal")
def marginal_api():
    try:
        feature = request.args.get("feature", "").strip()
        if not feature:
            raise ValueError("Select a feature.")

        if feature not in data.columns:
            raise ValueError(f"Feature '{feature}' does not exist.")

        bandwidth = float(request.args.get("bandwidth", 0.3))
        points = int(request.args.get("points", 100))

        if not 0 < bandwidth <= 10:
            raise ValueError("Bandwidth must be between 0 and 10.")

        if not 20 <= points <= 500:
            raise ValueError("Points must be between 20 and 500.")

        if is_discrete_feature(data, feature):
            result = discrete_marginal_distribution(data, feature)
            kind = "discrete"
        else:
            result = marginal_density(
                data, feature, bandwidth, points
            )
            kind = "continuous"

        return jsonify({
            "feature": feature,
            "kind": kind,
            "data": result,
            "observations_used": int(data[feature].notna().sum()),
        })

    except (ValueError, TypeError) as error:
        return jsonify({"error": str(error)}), 400


@app.get("/api/distribution/conditional")
def conditional_api():
    try:
        target = request.args.get("target", "").strip()
        raw_given = request.args.get("given", "{}")

        if not target:
            raise ValueError("Select a target feature.")

        try:
            given = json.loads(raw_given)
        except json.JSONDecodeError:
            raise ValueError("'given' must contain valid JSON.")

        if not isinstance(given, dict) or not given:
            raise ValueError(
                "Provide at least one conditioning feature and value."
            )

        if not all(isinstance(k, str) for k in given):
            raise ValueError("Condition feature names must be strings.")

        bandwidth = float(request.args.get("bandwidth", 0.3))
        points = int(request.args.get("points", 100))

        if not 0 < bandwidth <= 10:
            raise ValueError("Bandwidth must be between 0 and 10.")

        if not 20 <= points <= 500:
            raise ValueError("Points must be between 20 and 500.")

        result = conditional_feature_distribution(
            data=data,
            target=target,
            given=given,
            bandwidth=bandwidth,
            points=points,
        )

        return jsonify(result)

    except (ValueError, TypeError) as error:
        app.logger.warning("Conditional distribution error: %s", error)
        return jsonify({"error": str(error)}), 400

    except Exception:
        app.logger.exception("Unexpected conditional distribution error")
        return jsonify({
            "error": "Unexpected server error. Check the Flask terminal."
        }), 500


@app.route("/api/houses")
def home():
    # Convert NaN values to None before converting to JSON
    houses = info.astype(object).where(pd.notna(info), None)

    return jsonify(houses.to_dict(orient="records"))


@app.get("/api/neural-network/features")
def neural_network_features_api():
    return jsonify({"target": "Price", "features": CHAPTER5_FEATURES})


@app.post("/api/neural-network/train")
def neural_network_train_api():
    payload = request.get_json(silent=True) or {}
    features = payload.get("features", CHAPTER5_FEATURES)
    hidden_units = int(payload.get("hidden_units", 10))
    learning_rate = float(payload.get("learning_rate", 0.01))
    epochs = int(payload.get("epochs", 300))
    regularization = float(payload.get("regularization", 0.0001))
    batch_size = payload.get("batch_size")
    seed = int(payload.get("random_seed", 42))

    if not isinstance(features, list) or not features:
        return jsonify({"error": "Select at least one feature."}), 400
    invalid = [name for name in features if name not in CHAPTER5_FEATURES]
    if invalid:
        return jsonify({"error": f"Unsupported features: {invalid}"}), 400
    if not 1 <= hidden_units <= 100:
        return jsonify({"error": "hidden_units must be between 1 and 100."}), 400
    if not 0 < learning_rate <= 1:
        return jsonify({"error": "learning_rate must be between 0 and 1."}), 400
    if not 1 <= epochs <= 5000:
        return jsonify({"error": "epochs must be between 1 and 5000."}), 400
    if regularization < 0:
        return jsonify({"error": "regularization must be non-negative."}), 400

    frame = data.dropna(subset=["Price"]).copy()
    rng = np.random.default_rng(seed)
    indices = rng.permutation(len(frame))
    train_end = int(0.70 * len(frame))
    validation_end = int(0.85 * len(frame))
    train_index = indices[:train_end]
    validation_index = indices[train_end:validation_end]
    test_index = indices[validation_end:]

    preprocessor = StandardPreprocessor(features)
    preprocessor.fit(frame.iloc[train_index])
    X_train = preprocessor.transform_features(frame.iloc[train_index])
    X_validation = preprocessor.transform_features(frame.iloc[validation_index])
    X_test = preprocessor.transform_features(frame.iloc[test_index])
    y_train = preprocessor.transform_target(
        frame.iloc[train_index]["Price"]
    ).reshape(-1)
    y_validation = preprocessor.transform_target(
        frame.iloc[validation_index]["Price"]
    ).reshape(-1)
    y_test = preprocessor.transform_target(
        frame.iloc[test_index]["Price"]
    ).reshape(-1)

    model = BishopNeuralNetwork(
        input_size=len(features),
        hidden_size=hidden_units,
        learning_rate=learning_rate,
        regularization=regularization,
        random_seed=seed,
        batch_size=None if batch_size in (None, "", 0) else int(batch_size),
    )
    model.fit(
        X_train,
        y_train,
        X_validation=X_validation,
        y_validation=y_validation,
        epochs=epochs,
    )

    standardized_pred = model.predict(X_test).reshape(-1)
    test_pred = preprocessor.inverse_transform_target(standardized_pred)
    test_actual = preprocessor.inverse_transform_target(y_test)
    residual = test_pred - test_actual
    mse = float(np.mean(residual * residual))
    mae = float(np.mean(np.abs(residual)))
    denominator = float(np.sum((test_actual - np.mean(test_actual)) ** 2))
    r2 = (
        float(1.0 - np.sum(residual * residual) / denominator)
        if denominator > 0
        else 0.0
    )

    chapter5_state.update({
        "model": model,
        "preprocessor": preprocessor,
        "features": features,
    })

    sample_count = min(500, len(test_actual))
    sample_indices = np.linspace(
        0, len(test_actual) - 1, sample_count, dtype=int
    )
    return jsonify({
        "model": "bishop_neural_network",
        "features": features,
        "target": "Price",
        "hidden_units": hidden_units,
        "epochs": epochs,
        "learning_rate": learning_rate,
        "regularization": regularization,
        "training_loss": [float(value) for value in model.training_loss],
        "validation_loss": [float(value) for value in model.validation_loss],
        "metrics": {"mse": mse, "rmse": float(np.sqrt(mse)), "mae": mae, "r2": r2},
        "predictions": [
            {
                "actual": float(test_actual[index]),
                "predicted": float(test_pred[index]),
                "residual": float(test_actual[index] - test_pred[index]),
            }
            for index in sample_indices
        ],
    })


@app.post("/api/neural-network/predict")
def neural_network_predict_api():
    payload = request.get_json(silent=True) or {}
    model = chapter5_state["model"]
    preprocessor = chapter5_state["preprocessor"]
    features = chapter5_state["features"]
    if model is None or preprocessor is None:
        return jsonify({"error": "Train the neural network first."}), 400

    frame = pd.DataFrame([payload])
    missing = [name for name in features if name not in frame.columns]
    if missing:
        return jsonify({"error": f"Missing features: {missing}"}), 400
    X = preprocessor.transform_features(frame)
    standardized = model.predict(X).reshape(-1)
    price = preprocessor.inverse_transform_target(standardized)[0]
    if not np.isfinite(price):
        return jsonify({"error": "Prediction is not finite."}), 500
    return jsonify({"target": "Price", "prediction": float(price)})


@app.post("/api/neural-network/evaluate")
def neural_network_evaluate_api():
    model = chapter5_state["model"]
    preprocessor = chapter5_state["preprocessor"]
    features = chapter5_state["features"]
    if model is None or preprocessor is None:
        return jsonify({"error": "Train the neural network first."}), 400
    frame = data.dropna(subset=["Price"])
    X = preprocessor.transform_features(frame)
    y = preprocessor.inverse_transform_target(
        preprocessor.transform_target(frame["Price"])
    )
    standardized_pred = model.predict(X).reshape(-1)
    pred = preprocessor.inverse_transform_target(standardized_pred)
    residual = pred - y
    mse = float(np.mean(residual * residual))
    return jsonify({
        "metrics": {
            "mse": mse,
            "rmse": float(np.sqrt(mse)),
            "mae": float(np.mean(np.abs(residual))),
        },
        "observations": int(len(frame)),
        "features": features,
    })


@app.get("/api/neural-network/loss")
def neural_network_loss_api():
    model = chapter5_state["model"]
    if model is None:
        return jsonify({"error": "Train the neural network first."}), 400
    return jsonify({
        "training_loss": [float(value) for value in model.training_loss],
        "validation_loss": [float(value) for value in model.validation_loss],
    })


@app.get("/api/neural-network/hessian")
def neural_network_hessian_api():
    model = chapter5_state["model"]
    preprocessor = chapter5_state["preprocessor"]
    features = chapter5_state["features"]
    if model is None or preprocessor is None:
        return jsonify({"error": "Train the neural network first."}), 400
    frame = data.dropna(subset=["Price"]).iloc[:24]
    X = preprocessor.transform_features(frame)
    y = preprocessor.transform_target(frame["Price"]).reshape(-1, 1)
    hessian = numerical_hessian(model, X, y, epsilon=1e-4)
    result = analyze_hessian(hessian)
    return jsonify({
        "eigenvalues": [float(value) for value in result.eigenvalues],
        "condition_number": (
            None if not np.isfinite(result.condition_number)
            else float(result.condition_number)
        ),
        "symmetry_error": result.symmetry_error,
        "features": features,
    })


@app.post("/api/neural-network/mdn")
def neural_network_mdn_api():
    payload = request.get_json(silent=True) or {}
    features = payload.get("features", CHAPTER5_FEATURES)
    components = int(payload.get("components", 3))
    hidden_units = int(payload.get("hidden_units", 10))
    epochs = int(payload.get("epochs", 100))
    learning_rate = float(payload.get("learning_rate", 0.01))
    if not isinstance(features, list) or not features:
        return jsonify({"error": "Select at least one feature."}), 400
    if not 1 <= components <= 5:
        return jsonify({"error": "components must be between 1 and 5."}), 400

    frame = data.dropna(subset=["Price"]).iloc[:3000].copy()
    preprocessor = StandardPreprocessor(features)
    preprocessor.fit(frame)
    X = preprocessor.transform_features(frame)
    y = preprocessor.transform_target(frame["Price"]).reshape(-1)
    model = BishopMixtureDensityNetwork(
        input_size=len(features),
        components=components,
        hidden_size=hidden_units,
        learning_rate=learning_rate,
    )
    model.fit(X, y, epochs=epochs)
    mixing, means, scales, _ = model.forward(X)
    means_aud = means * preprocessor.target_std + preprocessor.target_mean
    scales_aud = scales * preprocessor.target_std
    return jsonify({
        "model": "bishop_mixture_density_network",
        "features": features,
        "target": "Price",
        "components": components,
        "training_loss": [float(value) for value in model.training_loss],
        "sample": {
            "mixing": [float(value) for value in mixing[0]],
            "means_aud": [float(value) for value in means_aud[0]],
            "scales_aud": [float(value) for value in scales_aud[0]],
        },
    })


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )

