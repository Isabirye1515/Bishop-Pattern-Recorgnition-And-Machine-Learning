import json
from urllib.parse import urlencode

import numpy as np
import pandas as pd

import app as backend


def test_parametric_distribution_endpoint_handles_poisson_and_dirichlet(monkeypatch):
    monkeypatch.setattr(
        backend,
        "data",
        pd.DataFrame({"Rooms": [1, 2, 3], "Price": [10, 20, 30]}),
    )
    client = backend.app.test_client()

    poisson = client.get("/api/distribution/model?family=poisson&rate=3")
    assert poisson.status_code == 200
    assert poisson.json["kind"] == "discrete"
    assert abs(sum(point["density"] for point in poisson.json["data"]) - 1) < 0.002

    dirichlet = client.get(
        "/api/distribution/model?family=dirichlet&alpha_values=2,3,4&points=30"
    )
    assert dirichlet.status_code == 200
    assert dirichlet.json["series"] == [
        "component_1",
        "component_2",
        "component_3",
    ]


def test_multivariate_polynomial_endpoint_validates_inputs_and_fits(monkeypatch):
    x, y, bathrooms = np.meshgrid(
        np.linspace(-2, 2, 5),
        np.linspace(-1, 3, 5),
        np.linspace(1, 3, 3),
    )
    x = x.ravel()
    y = y.ravel()
    bathrooms = bathrooms.ravel()
    monkeypatch.setattr(
        backend,
        "data",
        pd.DataFrame({
            "Rooms": x,
            "Distance": y,
            "Bathroom": bathrooms,
            "Price": 5 + 2 * x - y + x * bathrooms,
        }),
    )
    client = backend.app.test_client()

    response = client.get(
        "/api/polynomial-fit/multivariate"
        "?features=Rooms,Distance&degree=2&slice_value=1.5"
    )
    assert response.status_code == 200
    assert response.json["features"] == ["Rooms", "Distance"]
    assert response.json["slice_value"] == 1.5
    assert len(response.json["curvePoints"]) == 150

    three_input_response = client.get(
        "/api/polynomial-fit/multivariate?"
        + urlencode({
            "features": "Rooms,Distance,Bathroom",
            "degree": "2",
            "fixed_values": json.dumps({"Distance": 1.5, "Bathroom": 2}),
        })
    )
    assert three_input_response.status_code == 200
    assert three_input_response.json["fixed_values"] == {
        "Distance": 1.5,
        "Bathroom": 2,
    }

    invalid = client.get(
        "/api/polynomial-fit/multivariate?features=Rooms,Rooms&degree=2"
    )
    assert invalid.status_code == 400
