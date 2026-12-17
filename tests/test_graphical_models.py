import numpy as np
import pytest
from flask import Flask

from graphical_models.api import create_graphical_models_blueprint
from graphical_models.core import GraphicalModel, learn_bayesian_network


def alarm_model():
    return {
        "name": "Small alarm network",
        "type": "bayesian_network",
        "variables": [
            {"name": "A", "states": ["no", "yes"]},
            {"name": "B", "states": ["no", "yes"]},
            {"name": "C", "states": ["no", "yes"]},
            {"name": "D", "states": ["no", "yes"]},
        ],
        "edges": [["A", "C"], ["B", "C"], ["C", "D"]],
        "factors": [
            {"variables": ["A"], "values": [0.7, 0.3]},
            {"variables": ["B"], "values": [0.6, 0.4]},
            {"variables": ["A", "B", "C"], "values": [
                [[0.9, 0.1], [0.5, 0.5]],
                [[0.4, 0.6], [0.1, 0.9]],
            ]},
            {"variables": ["C", "D"], "values": [[0.8, 0.2], [0.1, 0.9]]},
        ],
    }


def test_variable_elimination_matches_direct_alarm_posterior():
    model = GraphicalModel(alarm_model())
    posterior = model.infer("A", {"D": "yes"})

    p_a_yes_d_yes = 0.3 * (
        0.6 * (0.6 * 0.9 + 0.4 * 0.2)
        + 0.4 * (0.9 * 0.9 + 0.1 * 0.2)
    )
    p_a_no_d_yes = 0.7 * (
        0.6 * (0.1 * 0.9 + 0.9 * 0.2)
        + 0.4 * (0.5 * 0.9 + 0.5 * 0.2)
    )
    expected_yes = p_a_yes_d_yes / (p_a_yes_d_yes + p_a_no_d_yes)
    assert posterior["probabilities"][1] == pytest.approx(expected_yes)


def test_d_separation_handles_common_cause_and_collider():
    common_cause = {
        "name": "Fork",
        "type": "bayesian_network",
        "variables": [{"name": name, "states": ["0", "1"]} for name in "ABC"],
        "edges": [["A", "B"], ["A", "C"]],
        "factors": [
            {"variables": ["A"], "values": [0.5, 0.5]},
            {"variables": ["A", "B"], "values": [[0.8, 0.2], [0.3, 0.7]]},
            {"variables": ["A", "C"], "values": [[0.8, 0.2], [0.3, 0.7]]},
        ],
    }
    collider = {
        "name": "Collider",
        "type": "bayesian_network",
        "variables": [{"name": name, "states": ["0", "1"]} for name in "ABC"],
        "edges": [["A", "C"], ["B", "C"]],
        "factors": [
            {"variables": ["A"], "values": [0.5, 0.5]},
            {"variables": ["B"], "values": [0.5, 0.5]},
            {"variables": ["A", "B", "C"], "values": [
                [[0.9, 0.1], [0.2, 0.8]],
                [[0.2, 0.8], [0.1, 0.9]],
            ]},
        ],
    }
    fork_model = GraphicalModel(common_cause)
    collider_model = GraphicalModel(collider)
    assert not fork_model.d_separated("B", "C")
    assert fork_model.d_separated("B", "C", ["A"])
    assert collider_model.d_separated("A", "B")
    assert not collider_model.d_separated("A", "B", ["C"])


def test_belief_propagation_matches_exact_on_tree_and_mrf():
    model = GraphicalModel(alarm_model())
    exact = model.infer("A", {"D": "yes"})
    approximate = model.infer("A", {"D": "yes"}, method="belief_propagation")
    np.testing.assert_allclose(approximate["probabilities"], exact["probabilities"], atol=1e-8)
    assert approximate["converged"]

    mrf = GraphicalModel({
        "name": "Pairwise MRF",
        "type": "markov_random_field",
        "variables": [
            {"name": "X", "states": ["0", "1"]},
            {"name": "Y", "states": ["0", "1"]},
        ],
        "edges": [],
        "factors": [
            {"variables": ["X"], "values": [1.0, 2.0]},
            {"variables": ["X", "Y"], "values": [[3.0, 1.0], [1.0, 4.0]]},
        ],
    })
    np.testing.assert_allclose(
        mrf.infer("Y")["probabilities"],
        mrf.infer("Y", method="belief_propagation")["probabilities"],
        atol=1e-8,
    )


def test_unconnected_variables_are_uniform_and_impossible_evidence_errors():
    model = GraphicalModel({
        "name": "Disconnected variables",
        "type": "markov_random_field",
        "variables": [
            {"name": "Observed", "states": ["no", "yes"]},
            {"name": "Unconnected", "states": ["low", "mid", "high"]},
        ],
        "edges": [],
        "factors": [{"variables": ["Observed"], "values": [1.0, 0.0]}],
    })
    np.testing.assert_allclose(model.infer("Unconnected")["probabilities"], [1 / 3] * 3)
    assert model.partition_function() == pytest.approx(3.0)
    assert model.partition_function({"Unconnected": "low"}) == pytest.approx(1.0)
    with pytest.raises(ValueError, match="zero probability"):
        model.infer("Observed", {"Observed": "yes"})


def test_partition_function_and_max_sum_message_trace():
    model = GraphicalModel({
        "name": "Pairwise potentials",
        "type": "markov_random_field",
        "variables": [
            {"name": "X", "states": ["0", "1"]},
            {"name": "Y", "states": ["0", "1"]},
        ],
        "edges": [],
        "factors": [
            {"variables": ["X"], "values": [1.0, 2.0]},
            {"variables": ["X", "Y"], "values": [[3.0, 1.0], [1.0, 4.0]]},
        ],
    })
    assert model.partition_function() == pytest.approx(14.0)
    maximum = model.max_sum("X", include_trace=True)
    assert maximum["best_state"] == "1"
    assert maximum["message_trace"]
    sum_product = model.infer("Y", method="belief_propagation", include_trace=True)
    assert sum_product["message_trace"]


def test_learning_cpds_with_smoothing_and_cycle_validation():
    structure = {**alarm_model(), "factors": []}
    structure["variables"] = [
        {"name": "A", "states": ["no", "yes"]},
        {"name": "B", "states": ["no", "yes"]},
    ]
    structure["edges"] = [["A", "B"]]
    learned = learn_bayesian_network(
        structure,
        [{"A": "no", "B": "no"}, {"A": "yes", "B": "yes"}],
        smoothing=1,
    )
    assert learned["factors"][1]["values"] == [[2 / 3, 1 / 3], [1 / 3, 2 / 3]]
    GraphicalModel(learned)

    cyclic = {
        **learned,
        "edges": [["A", "B"], ["B", "A"]],
    }
    with pytest.raises(ValueError, match="directed acyclic"):
        GraphicalModel(cyclic)


def test_graphical_models_api_export_and_saved_inference(tmp_path):
    app = Flask(__name__)
    app.register_blueprint(create_graphical_models_blueprint(tmp_path / "modles"))
    client = app.test_client()
    invalid = client.post("/api/graphical-models/validate", json={
        **alarm_model(),
        "edges": [["A", "C"], ["C", "A"]],
    })
    assert invalid.status_code == 400

    response = client.post("/api/graphical-models/export", json={"model": alarm_model()})
    assert response.status_code == 200
    model_id = response.json["model_id"]
    assert client.get("/api/graphical-models/models").json["models"][0]["model_id"] == model_id
    query = client.post(
        f"/api/graphical-models/models/{model_id}/infer",
        json={"query": "A", "evidence": {"D": "yes"}},
    )
    assert query.status_code == 200
    assert sum(query.json["probabilities"]) == pytest.approx(1.0)
    assert client.get("/api/graphical-models/models/../app").status_code == 404
