from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from flask import Flask

from graphical_models.api import create_graphical_models_blueprint
from graphical_models.retail import RetailDataset, RetailDatasetError, empirical_distribution


ROOT = Path(__file__).resolve().parents[1]


def small_retail_frame():
    return pd.DataFrame({
        "Transaction ID": [1, 2, 3, 4, 5, 6],
        "Date": [
            "2024-01-03", "2024-02-04", "2024-03-05",
            "2024-04-06", "bad-date", None,
        ],
        "Customer ID": ["C1", "C2", "C3", "C4", "C5", "C6"],
        "Gender": ["Female", "Male", "Female", "Male", "", "Female"],
        "Age": [20, 30, 40, 50, "bad-age", None],
        "Product Category": [
            "Electronics", "Beauty", "Electronics", "Beauty", "Beauty", "Electronics",
        ],
        "Quantity": [1, 2, 1, 2, 3, 1],
        "Price per Unit": [100, 100, 200, 200, 50, 100],
        "Total Amount": [100, 200, 200, 400, 200, 100],
    })


def test_default_retail_csv_schema_identifiers_and_probabilities():
    prepared = RetailDataset(ROOT / "retail_sales_dataset.csv").prepare()

    assert prepared["rows"] == 1000
    names = {variable["name"] for variable in prepared["variables"]}
    assert "Customer ID" not in names and "Transaction ID" not in names
    assert {"AgeGroup", "PricePerUnitBand", "TotalAmountBand", "HighValue"} <= names
    assert {"Transaction ID", "Customer ID"} == set(prepared["identifiers_excluded"])
    assert "Customer ID" in prepared["preview"][0]
    assert prepared["deterministic_relationship"]["valid_rows"] == 1000
    assert (
        prepared["deterministic_relationship"]["matching_rows"]
        + prepared["deterministic_relationship"]["mismatch_rows"]
        == 1000
    )
    result = empirical_distribution(
        prepared["records"],
        prepared["variables"],
        "ProductCategory",
        {"Gender": "Female"},
    )
    assert result["observations"] > 0
    assert sum(result["probabilities"]) == pytest.approx(1.0)
    assert result["source"] == "observed retail dataset frequencies"


def test_date_features_bins_missing_invalid_and_deterministic_check(tmp_path):
    csv_path = tmp_path / "retail.csv"
    small_retail_frame().to_csv(csv_path, index=False)
    prepared = RetailDataset(csv_path).prepare({
        "bins": {"Age": 3, "Price per Unit": 2, "Total Amount": 3},
        "strategy": "equal_width",
        "date_features": ["month"],
        "high_value_threshold": 200,
    })

    assert "Month" in {variable["name"] for variable in prepared["variables"]}
    assert "DayOfWeek" not in {variable["name"] for variable in prepared["variables"]}
    assert prepared["config"]["high_value_threshold"] == 200
    columns = {column["name"]: column for column in prepared["columns"]}
    assert columns["Age"]["invalid_count"] == 1
    assert columns["Age"]["missing_count"] == 1
    assert columns["Date"]["invalid_count"] == 1
    assert prepared["deterministic_relationship"]["matching_rows"] == 5
    assert prepared["deterministic_relationship"]["mismatch_rows"] == 1
    age = next(variable for variable in prepared["variables"] if variable["name"] == "AgeGroup")
    assert any(state.startswith("Q") for state in age["states"])
    assert "Missing" in age["states"]
    assert prepared["preview"][4]["Age"] == "bad-age"
    assert prepared["preview"][4]["Total Amount"] == 200


def test_retail_csv_schema_and_preparation_options_are_validated(tmp_path):
    invalid_path = tmp_path / "missing-column.csv"
    small_retail_frame().drop(columns=["Customer ID"]).to_csv(invalid_path, index=False)
    with pytest.raises(RetailDatasetError, match="missing required columns"):
        RetailDataset(invalid_path).prepare()

    valid_path = tmp_path / "valid.csv"
    small_retail_frame().to_csv(valid_path, index=False)
    with pytest.raises(RetailDatasetError, match="bins must be"):
        RetailDataset(valid_path).prepare({"bins": {"Age": 1}})
    with pytest.raises(RetailDatasetError, match="strategy"):
        RetailDataset(valid_path).prepare({"strategy": "custom"})


def test_retail_dataset_api_learns_exports_and_blocks_target_leakage(tmp_path):
    csv_path = tmp_path / "retail.csv"
    small_retail_frame().to_csv(csv_path, index=False)
    app = Flask(__name__)
    app.register_blueprint(
        create_graphical_models_blueprint(tmp_path / "modles", csv_path)
    )
    client = app.test_client()

    info = client.get("/api/graphical-models/dataset")
    assert info.status_code == 200
    assert info.json["rows"] == 6
    assert "Customer ID" not in {
        variable["name"] for variable in info.json["variables"]
    }

    learned = client.post("/api/graphical-models/dataset/learn", json={
        "variables": ["Gender", "ProductCategory", "Quantity", "PricePerUnitBand", "HighValue"],
        "edges": [["Gender", "ProductCategory"]],
        "smoothing": 1,
    })
    assert learned.status_code == 200
    assert learned.json["training_rows"] == 6

    exported = client.post("/api/graphical-models/export", json={
        "model": learned.json["model"],
    })
    assert exported.status_code == 200
    saved = client.get(
        f"/api/graphical-models/models/{exported.json['model_id']}"
    )
    assert saved.status_code == 200
    assert saved.json["model"]["variables"][0]["name"] == "Gender"

    leakage = client.post("/api/graphical-models/dataset/compare", json={
        "model": learned.json["model"],
        "query": "HighValue",
        "evidence": {"Quantity": "1", "PricePerUnitBand": "Q1 [50, 200]"},
    })
    assert leakage.status_code == 400
    assert "leaks" in leakage.json["error"]

    exercises = client.post("/api/graphical-models/dataset/exercises", json={})
    assert exercises.status_code == 200
    assert len(exercises.json["exercises"]) == 7

    factor_model = client.post("/api/graphical-models/dataset/factor-model", json={
        "variables": ["Gender", "ProductCategory", "Quantity"],
        "edges": [["Gender", "ProductCategory"], ["ProductCategory", "Quantity"]],
        "type": "factor_graph",
        "smoothing": 1,
    })
    assert factor_model.status_code == 200
    assert factor_model.json["model"]["type"] == "factor_graph"
    assert factor_model.json["partition_function"] > 0


def test_bic_structure_learning_finds_predictive_dependency():
    from graphical_models.retail import learn_structure_bic

    records = [
        {"A": "off", "B": "off", "C": "0"},
        {"A": "off", "B": "off", "C": "1"},
        {"A": "on", "B": "on", "C": "0"},
        {"A": "on", "B": "on", "C": "1"},
    ] * 30
    result = learn_structure_bic(
        [
            {"name": name, "states": states}
            for name, states in [
                ("A", ["off", "on"]),
                ("B", ["off", "on"]),
                ("C", ["0", "1"]),
            ]
        ],
        records,
        max_parents=1,
        max_edges=3,
    )
    assert ["A", "B"] in result["edges"]
    assert "not causal" in result["note"]
    assert np.isfinite(result["bic_score"])
