import numpy as np
import pandas as pd

from bishop_neural_network import (
    BishopNeuralNetwork,
    mean_squared_error_bishop,
    sum_of_squares_error,
    tanh_activation,
    tanh_derivative,
)
from gradient_check import numerical_gradient, relative_gradient_errors
from hessian import analyze_hessian, numerical_hessian
from mixture_density_network import (
    BishopMixtureDensityNetwork,
    softmax,
)
from neural_network_artifact import load_model_artifact, save_model_artifact
from preprocessing import StandardPreprocessor


def test_activation_and_derivative():
    values = np.array([-1.0, 0.0, 1.0])
    activation = tanh_activation(values)
    np.testing.assert_allclose(activation, np.tanh(values), atol=1e-12)
    np.testing.assert_allclose(
        tanh_derivative(values), 1.0 - activation * activation, atol=1e-12
    )


def test_forward_dimensions_and_loss():
    model = BishopNeuralNetwork(input_size=3, hidden_size=4)
    X = np.ones((5, 3))
    prediction, cache = model.forward(X)
    assert prediction.shape == (5, 1)
    assert cache["Z1"].shape == (5, 4)
    assert sum_of_squares_error(np.zeros((2, 1)), np.ones((2, 1))) == 1.0
    assert mean_squared_error_bishop(np.zeros((2, 1)), np.ones((2, 1))) == 0.5


def test_gradient_check_passes():
    rng = np.random.default_rng(7)
    X = rng.normal(size=(8, 3))
    y = (X @ np.array([1.0, -0.5, 0.25])).reshape(-1, 1)
    model = BishopNeuralNetwork(
        input_size=3, hidden_size=4, learning_rate=0.01,
        regularization=0.01, random_seed=7
    )
    _, cache = model.forward(X)
    analytical = model.analytical_gradient(X, y)
    numerical = numerical_gradient(model, X, y, epsilon=1e-6)
    relative = relative_gradient_errors(analytical, numerical)
    assert float(np.max(relative)) < 2e-4


def test_deep_multi_output_regression_gradient_and_jacobian():
    rng = np.random.default_rng(12)
    X = rng.normal(size=(6, 3))
    y = rng.normal(size=(6, 2))
    model = BishopNeuralNetwork(
        input_size=3,
        architecture=[3, 5, 4, 2],
        random_seed=8,
        regularization=0.02,
    )
    predictions, cache = model.forward(X)
    assert predictions.shape == (6, 2)
    assert cache["activations"][2].shape == (6, 4)
    analytical = model.analytical_gradient(X, y)
    numerical = numerical_gradient(model, X, y, epsilon=1e-6)
    assert float(np.max(relative_gradient_errors(analytical, numerical))) < 3e-4

    jacobian = model.input_jacobian(X[:1])
    assert jacobian.shape == (1, 2, 3)
    epsilon = 1e-6
    expected = np.empty((2, 3))
    for feature in range(3):
        plus, minus = X[:1].copy(), X[:1].copy()
        plus[0, feature] += epsilon
        minus[0, feature] -= epsilon
        expected[:, feature] = (
            model.predict(plus)[0] - model.predict(minus)[0]
        ) / (2 * epsilon)
    np.testing.assert_allclose(jacobian[0], expected, atol=2e-5, rtol=2e-4)
    assert model.output_jacobian_wrt_activation(X[:1], 1).shape == (1, 2, 5)
    first_layer_jacobian = model.first_hidden_weight_jacobian(X[:1])
    assert first_layer_jacobian.shape == (1, 5, 15)
    original = model.flatten_parameters()
    plus, minus = original.copy(), original.copy()
    plus[0] += epsilon
    minus[0] -= epsilon
    model.set_parameters(plus)
    z_plus = model.forward(X[:1])[1]["Z1"][0, 0]
    model.set_parameters(minus)
    z_minus = model.forward(X[:1])[1]["Z1"][0, 0]
    model.set_parameters(original)
    np.testing.assert_allclose(
        first_layer_jacobian[0, 0, 0],
        (z_plus - z_minus) / (2 * epsilon),
        atol=2e-5,
        rtol=2e-4,
    )


def test_multiclass_softmax_cross_entropy_gradient():
    rng = np.random.default_rng(14)
    X = rng.normal(size=(7, 3))
    labels = np.array([0, 2, 1, 0, 2, 2, 1])
    model = BishopNeuralNetwork(
        input_size=3,
        architecture=[3, 4, 3],
        task_type="multiclass",
        random_seed=5,
    )
    prediction = model.predict(X)
    np.testing.assert_allclose(np.sum(prediction, axis=1), 1.0, atol=1e-12)
    analytical = model.analytical_gradient(X, labels)
    numerical = numerical_gradient(model, X, labels, epsilon=1e-6)
    assert float(np.max(relative_gradient_errors(analytical, numerical))) < 3e-4


def test_multilabel_outputs_and_validation():
    X = np.array([[0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
    targets = np.array([[0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
    model = BishopNeuralNetwork(
        input_size=2,
        architecture=[2, 3, 2],
        task_type="multilabel",
        random_seed=2,
    )
    model.fit(X, targets, epochs=3)
    assert model.predict(X).shape == (3, 2)
    assert np.isfinite(model.evaluate(X, targets)["accuracy"])
    with np.testing.assert_raises_regex(ValueError, "between 0 and 1"):
        model.fit(X, targets * 2, epochs=1)


def test_training_loss_decreases_on_deterministic_data():
    X = np.linspace(-1.0, 1.0, 40).reshape(-1, 1)
    y = (X ** 3).reshape(-1)
    model = BishopNeuralNetwork(
        input_size=1, hidden_size=8, learning_rate=0.03,
        batch_size=None, random_seed=3
    )
    model.fit(X, y, epochs=500)
    assert model.training_loss[-1] < model.training_loss[0]
    assert np.isfinite(model.predict(X)).all()


def test_preprocessing_uses_training_statistics_and_inverse_transform():
    frame = pd.DataFrame({
        "Rooms": [1.0, 2.0, 3.0, 4.0],
        "Price": [100.0, 200.0, 300.0, 400.0],
    })
    preprocessor = StandardPreprocessor(["Rooms"])
    preprocessor.fit(frame)
    standardized = preprocessor.transform_features(frame)
    np.testing.assert_allclose(np.mean(standardized[:, 0]), 0.0, atol=1e-12)
    np.testing.assert_allclose(np.std(standardized[:, 0]), 1.0, atol=1e-12)
    target = preprocessor.transform_target(frame["Price"])
    np.testing.assert_allclose(
        preprocessor.inverse_transform_target(target), frame["Price"].to_numpy(),
        atol=1e-12
    )


def test_saved_model_artifact_preserves_predictions_and_preprocessing(tmp_path):
    frame = pd.DataFrame({
        "Rooms": [1.0, 2.0, 3.0, 4.0],
        "Distance": [2.0, 4.0, 6.0, 8.0],
        "Price": [100.0, 200.0, 300.0, 400.0],
    })
    preprocessor = StandardPreprocessor(["Rooms", "Distance"]).fit(frame)
    X = preprocessor.transform_features(frame)
    model = BishopNeuralNetwork(input_size=2, hidden_size=3, random_seed=5)
    model.fit(X, preprocessor.transform_target(frame["Price"]), epochs=5)
    expected = preprocessor.inverse_transform_target(model.predict(X).reshape(-1))

    artifact_path = save_model_artifact(
        tmp_path / "nested" / "house_model.npz", model, preprocessor
    )
    loaded_model, loaded_preprocessor, metadata = load_model_artifact(artifact_path)
    actual = loaded_preprocessor.inverse_transform_target(
        loaded_model.predict(loaded_preprocessor.transform_features(frame)).reshape(-1)
    )

    np.testing.assert_allclose(actual, expected)
    assert metadata["feature_names"] == ["Rooms", "Distance"]
    assert metadata["target_name"] == "Price"


def test_multidimensional_artifact_preserves_architecture_and_targets(tmp_path):
    frame = pd.DataFrame({
        "x1": [0.0, 1.0, 2.0, 3.0],
        "x2": [1.0, 0.0, 1.0, 0.0],
        "y1": [2.0, 4.0, 6.0, 8.0],
        "y2": [3.0, 2.0, 5.0, 4.0],
    })
    preprocessor = StandardPreprocessor(
        ["x1", "x2"], ["y1", "y2"]
    ).fit(frame)
    X = preprocessor.transform_features(frame)
    model = BishopNeuralNetwork(
        input_size=2,
        architecture=[2, 4, 3, 2],
        random_seed=11,
    )
    model.fit(
        X,
        preprocessor.transform_target(frame[["y1", "y2"]]),
        epochs=2,
    )
    expected = model.predict(X)

    artifact_path = save_model_artifact(
        tmp_path / "multi_output.npz", model, preprocessor
    )
    loaded_model, loaded_preprocessor, metadata = load_model_artifact(artifact_path)
    actual = loaded_model.predict(
        loaded_preprocessor.transform_features(frame)
    )
    np.testing.assert_allclose(actual, expected)
    assert metadata["architecture"] == [2, 4, 3, 2]
    np.testing.assert_array_equal(
        loaded_preprocessor.inverse_transform_target(
            loaded_preprocessor.transform_target(frame[["y1", "y2"]])
        ),
        frame[["y1", "y2"]].to_numpy(),
    )


def test_numerical_hessian_is_symmetric():
    X = np.linspace(-1.0, 1.0, 12).reshape(-1, 1)
    y = (2.0 * X).reshape(-1)
    model = BishopNeuralNetwork(
        input_size=1, hidden_size=2, learning_rate=0.01, random_seed=4
    )
    hessian = numerical_hessian(model, X, y, epsilon=1e-4)
    result = analyze_hessian(hessian)
    assert result.symmetry_error < 1e-8


def test_mdn_softmax_and_positive_scales():
    mixing = softmax(np.array([[1000.0, 999.0, -1000.0]]))
    np.testing.assert_allclose(np.sum(mixing, axis=1), np.array([1.0]), atol=1e-12)
    X = np.linspace(-1.0, 1.0, 20).reshape(-1, 1)
    y = (X ** 2).reshape(-1)
    model = BishopMixtureDensityNetwork(
        input_size=1, components=3, hidden_size=4,
        learning_rate=0.001, random_seed=9,
    )
    model.fit(X, y, epochs=5)
    _, _, scales, _ = model.forward(X)
    assert np.isfinite(scales).all()
    assert np.min(scales) > 0.0
