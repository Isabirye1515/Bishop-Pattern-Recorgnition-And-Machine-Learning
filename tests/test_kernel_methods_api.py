import pandas as pd
from flask import Flask

from kernel_methods.api import create_kernel_methods_blueprint


def test_linear_binary_svc_returns_margin_lines_and_raw_support_vectors(tmp_path):
    values = [index / 25 - 2 for index in range(100)]
    frame = pd.DataFrame({
        "first": values,
        "second": [float(index % 2) for index in range(100)],
        "class": ["positive" if value > 0 else "negative" for value in values],
    })
    dataset_path = tmp_path / "linear_classes.csv"
    frame.to_csv(dataset_path, index=False)

    app = Flask(__name__)
    app.register_blueprint(create_kernel_methods_blueprint(dataset_path))
    response = app.test_client().post(
        "/api/kernel-methods/train",
        json={
            "features": ["first", "second"],
            "target": "class",
            "task": "classification",
            "method": "svc",
            "kernel": "linear",
            "C": 1,
        },
    )

    assert response.status_code == 200
    result = response.json
    plot = result["margin_plot"]
    assert plot["x_feature"] == "first"
    assert plot["y_feature"] == "second"
    assert {line["level"] for line in plot["lines"]} == {-1, 0, 1}
    assert plot["support_vectors"]
    assert abs(result["support_vectors"][0][0]) < 0.1
