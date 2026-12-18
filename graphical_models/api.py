"""Flask endpoints for graphical-model inference, learning, and saved models."""

from __future__ import annotations

import json
import re
import uuid
from pathlib import Path
from typing import Any

import numpy as np
from flask import Blueprint, current_app, jsonify, request

from graphical_models.core import GraphicalModel, learn_bayesian_network
from graphical_models.retail import (
    RetailDataset,
    RetailDatasetError,
    build_retail_factor_model,
    build_retail_exercises,
    empirical_distribution,
    learn_structure_bic,
)


EXAMPLES = {
    "alarm": {
        "name": "Alarm network",
        "type": "bayesian_network",
        "variables": [
            {"name": "Burglary", "states": ["false", "true"]},
            {"name": "Earthquake", "states": ["false", "true"]},
            {"name": "Alarm", "states": ["false", "true"]},
            {"name": "JohnCalls", "states": ["false", "true"]},
            {"name": "MaryCalls", "states": ["false", "true"]},
        ],
        "edges": [
            ["Burglary", "Alarm"], ["Earthquake", "Alarm"],
            ["Alarm", "JohnCalls"], ["Alarm", "MaryCalls"],
        ],
        "factors": [
            {"variables": ["Burglary"], "values": [0.999, 0.001]},
            {"variables": ["Earthquake"], "values": [0.998, 0.002]},
            {"variables": ["Burglary", "Earthquake", "Alarm"],
             "values": [[[0.999, 0.001], [0.71, 0.29]],
                        [[0.06, 0.94], [0.05, 0.95]]]},
            {"variables": ["Alarm", "JohnCalls"],
             "values": [[0.95, 0.05], [0.1, 0.9]]},
            {"variables": ["Alarm", "MaryCalls"],
             "values": [[0.99, 0.01], [0.3, 0.7]]},
        ],
    },
    "mrf": {
        "name": "Three-node pairwise Markov network",
        "type": "markov_random_field",
        "variables": [
            {"name": "A", "states": ["off", "on"]},
            {"name": "B", "states": ["off", "on"]},
            {"name": "C", "states": ["off", "on"]},
        ],
        "edges": [],
        "factors": [
            {"variables": ["A"], "values": [1.0, 0.8]},
            {"variables": ["A", "B"], "values": [[3.0, 0.5], [0.5, 3.0]]},
            {"variables": ["B", "C"], "values": [[3.0, 0.5], [0.5, 3.0]]},
        ],
    },
    "factor_graph": {
        "name": "Factor graph: two evidence variables and a shared cause",
        "type": "factor_graph",
        "variables": [
            {"name": "Cause", "states": ["absent", "present"]},
            {"name": "SignalA", "states": ["quiet", "active"]},
            {"name": "SignalB", "states": ["quiet", "active"]},
        ],
        "edges": [],
        "factors": [
            {"variables": ["Cause"], "values": [0.8, 0.2]},
            {"variables": ["Cause", "SignalA"],
             "values": [[0.9, 0.1], [0.15, 0.85]]},
            {"variables": ["Cause", "SignalB"],
             "values": [[0.85, 0.15], [0.2, 0.8]]},
        ],
    },
}


def create_graphical_models_blueprint(
    models_directory: Path,
    retail_dataset_path: Path | None = None,
) -> Blueprint:
    blueprint = Blueprint(
        "graphical_models", __name__, url_prefix="/api/graphical-models"
    )
    models_directory = Path(models_directory)
    if retail_dataset_path is None:
        retail_dataset_path = Path(__file__).resolve().parents[1] / "retail_sales_dataset.csv"
    retail_dataset = RetailDataset(retail_dataset_path)

    def body() -> dict[str, Any]:
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            raise ValueError("A JSON request body is required.")
        return payload

    def retail_variables(prepared: dict[str, Any], names: Any) -> list[dict[str, Any]]:
        if not isinstance(names, list) or not names:
            raise RetailDatasetError("Select at least one prepared retail variable.")
        available = {variable["name"]: variable for variable in prepared["variables"]}
        if (
            any(not isinstance(name, str) or name not in available for name in names)
            or len(set(names)) != len(names)
        ):
            raise RetailDatasetError(
                "Retail models may use each prepared non-identifier variable at most once."
            )
        return [
            {"name": name, "states": available[name]["states"]}
            for name in names
        ]

    def stored_model(model_id: str) -> tuple[Path, dict[str, Any]] | None:
        if not re.fullmatch(r"gm-[A-Za-z0-9_-]{1,60}", model_id):
            return None
        directory = models_directory.resolve()
        path = (directory / f"{model_id}.json").resolve()
        if path.parent != directory or not path.is_file():
            return None
        try:
            spec = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise ValueError(f"Could not read saved model {model_id}: {error}") from error
        GraphicalModel(spec)
        return path, spec

    @blueprint.get("/examples")
    def examples_api():
        return jsonify({"examples": EXAMPLES})

    @blueprint.post("/validate")
    def validate_api():
        try:
            model = GraphicalModel(body())
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({
            "valid": True,
            "name": model.name,
            "type": model.model_type,
            "variables": model.spec["variables"],
            "factor_count": len(model.factors),
            "edges": model.edges,
        })

    @blueprint.post("/infer")
    def infer_api():
        try:
            payload = body()
            model = GraphicalModel(payload.get("model"))
            query = payload.get("query")
            evidence = payload.get("evidence", {})
            method = payload.get("method", "exact")
            result = model.infer(
                query,
                evidence,
                method=method,
                max_iterations=payload.get("max_iterations", 100),
                include_trace=payload.get("trace", False) is True,
            )
            if (
                model.model_type == "bayesian_network"
                and isinstance(payload.get("d_separation"), dict)
            ):
                check = payload["d_separation"]
                result["d_separated"] = model.d_separated(
                    check.get("first"),
                    check.get("second"),
                    check.get("conditioned", []),
                )
            return jsonify(result)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

    @blueprint.post("/partition")
    def partition_api():
        try:
            payload = body()
            model = GraphicalModel(payload.get("model"))
            partition = model.partition_function(payload.get("evidence", {}))
            return jsonify({
                "partition_function": partition,
                "log_partition_function": float(np.log(partition)) if partition > 0 else None,
                "method": "exact variable elimination",
            })
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

    @blueprint.post("/max-sum")
    def max_sum_api():
        try:
            payload = body()
            model = GraphicalModel(payload.get("model"))
            result = model.max_sum(
                payload.get("query"),
                payload.get("evidence", {}),
                max_iterations=payload.get("max_iterations", 100),
                include_trace=payload.get("trace", False) is True,
            )
            return jsonify(result)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

    @blueprint.get("/dataset")
    def retail_dataset_info_api():
        if request.args.get("dataset", "retail") != "retail":
            return jsonify({"error": "Only the built-in retail dataset is currently available."}), 400
        try:
            prepared = retail_dataset.prepare()
        except RetailDatasetError as error:
            return jsonify({"error": str(error)}), 400
        prepared.pop("records", None)
        return jsonify(prepared)

    @blueprint.post("/dataset/prepare")
    def prepare_retail_dataset_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            prepared.pop("records", None)
        except (TypeError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify(prepared)

    @blueprint.post("/dataset/exercises")
    def retail_exercises_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            exercises = build_retail_exercises(prepared)
        except (TypeError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({
            "dataset": prepared["name"],
            "rows": prepared["rows"],
            "exercises": exercises,
            "note": (
                "Probabilities are observed transaction frequencies. They describe "
                "statistical dependencies, not causal effects."
            ),
        })

    @blueprint.post("/dataset/learn")
    def learn_retail_model_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            variables = retail_variables(prepared, payload.get("variables"))
            names = [variable["name"] for variable in variables]
            structure = {
                "name": payload.get("name", "Retail Bayesian network"),
                "type": "bayesian_network",
                "variables": variables,
                "edges": payload.get("edges", []),
                "factors": [],
            }
            GraphicalModel(structure, require_factors=False)
            records = [
                {name: row[name] for name in names}
                for row in prepared["records"]
            ]
            model = learn_bayesian_network(
                structure,
                records,
                payload.get("smoothing", 1.0),
            )
        except (TypeError, ValueError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({
            "model": model,
            "training_rows": len(records),
            "variables": names,
            "note": "Learned edges encode statistical structure and are not causal claims.",
        })

    @blueprint.post("/dataset/structure-learn")
    def learn_retail_structure_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            variables = retail_variables(prepared, payload.get("variables"))
            names = [variable["name"] for variable in variables]
            records = [
                {name: row[name] for name in names}
                for row in prepared["records"]
            ]
            result = learn_structure_bic(
                variables,
                records,
                max_parents=payload.get("max_parents", 3),
                max_edges=payload.get("max_edges", 24),
            )
        except (TypeError, ValueError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify(result)

    @blueprint.post("/dataset/factor-model")
    def build_retail_factor_model_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            variables = retail_variables(prepared, payload.get("variables"))
            names = [variable["name"] for variable in variables]
            records = [
                {name: row[name] for name in names}
                for row in prepared["records"]
            ]
            model = build_retail_factor_model(
                variables,
                records,
                payload.get("edges", []),
                model_type=payload.get("type", "markov_random_field"),
                smoothing=payload.get("smoothing", 1.0),
            )
            partition = GraphicalModel(model).partition_function()
        except (TypeError, ValueError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({
            "model": model,
            "partition_function": partition,
            "training_rows": len(records),
            "note": (
                "Unary factors are smoothed empirical marginals; pairwise factors are "
                "smoothed joint-to-independent-marginal ratios. This is a statistical "
                "factorization, not a causal model."
            ),
        })

    @blueprint.post("/dataset/compare")
    def compare_retail_model_api():
        try:
            payload = body()
            prepared = retail_dataset.prepare(payload.get("config"))
            model = GraphicalModel(payload.get("model"))
            query = payload.get("query")
            evidence = payload.get("evidence", {})
            if not isinstance(evidence, dict):
                raise RetailDatasetError("Evidence must map variables to states.")
            if query not in model.states or any(name not in model.states for name in evidence):
                raise RetailDatasetError("Query and evidence must use variables in the selected model.")
            if query in evidence:
                raise RetailDatasetError("Do not use the prediction target as evidence.")
            target_leakage = (
                query == "HighValue" and "TotalAmountBand" in evidence
            ) or (
                query == "TotalAmountBand" and "HighValue" in evidence
            ) or (
                query in {"HighValue", "TotalAmountBand"}
                and {"Quantity", "PricePerUnitBand"}.issubset(evidence)
            )
            if target_leakage:
                raise RetailDatasetError(
                    "This evidence leaks the transaction-value target. Do not combine "
                    "the target with its deterministic source or use Quantity and "
                    "Price per Unit together when predicting Total Amount."
                )
            empirical = empirical_distribution(
                prepared["records"], prepared["variables"], query, evidence
            )
            model_result = model.infer(query, evidence)
        except (TypeError, ValueError, RetailDatasetError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({
            "empirical": empirical,
            "model": model_result,
            "note": "Empirical and model probabilities are associational, not causal.",
        })

    @blueprint.post("/learn")
    def learn_api():
        try:
            payload = body()
            learned = learn_bayesian_network(
                payload.get("model"),
                payload.get("records"),
                payload.get("smoothing", 1.0),
            )
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400
        return jsonify({"model": learned})

    @blueprint.post("/export")
    def export_api():
        try:
            spec = body().get("model")
            model = GraphicalModel(spec)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400
        model_id = f"gm-{uuid.uuid4().hex[:12]}"
        try:
            directory = models_directory.resolve()
            directory.mkdir(parents=True, exist_ok=True)
            path = (directory / f"{model_id}.json").resolve()
            if path.parent != directory:
                return jsonify({"error": "Invalid model destination."}), 400
            path.write_text(
                json.dumps(model.spec, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
        except OSError:
            current_app.logger.exception("Could not save graphical model artifact.")
            return jsonify({"error": "Could not save the graphical model."}), 500
        return jsonify({
            "model_id": model_id,
            "name": model.name,
            "type": model.model_type,
            "variables": list(model.states),
        })

    @blueprint.post("/import")
    def import_api():
        try:
            payload = body()
            spec = payload.get("model", payload)
            model = GraphicalModel(spec)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        model_id = f"gm-{uuid.uuid4().hex[:12]}"
        try:
            directory = models_directory.resolve()
            directory.mkdir(parents=True, exist_ok=True)
            path = (directory / f"{model_id}.json").resolve()
            if path.parent != directory:
                return jsonify({"error": "Invalid model destination."}), 400
            path.write_text(
                json.dumps(model.spec, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
        except OSError:
            current_app.logger.exception("Could not import graphical model.")
            return jsonify({"error": "Could not import the graphical model."}), 500

        return jsonify({
            "model_id": model_id,
            "name": model.name,
            "type": model.model_type,
            "variables": list(model.states),
            "source": "external_agent",
        }), 201

    @blueprint.get("/models")
    def models_api():
        saved = []
        try:
            models_directory.mkdir(parents=True, exist_ok=True)
            paths = sorted(models_directory.glob("gm-*.json"))
            for path in paths:
                model_id = path.stem
                stored = stored_model(model_id)
                if stored is None:
                    continue
                model = GraphicalModel(stored[1])
                saved.append({
                    "model_id": model_id,
                    "name": model.name,
                    "type": model.model_type,
                    "variables": list(model.states),
                })
        except (OSError, ValueError):
            current_app.logger.exception("Could not list saved graphical models.")
            return jsonify({"error": "Could not load saved graphical models."}), 500
        return jsonify({"models": saved})

    @blueprint.get("/models/<model_id>")
    def get_model_api(model_id: str):
        try:
            saved = stored_model(model_id)
        except ValueError as error:
            return jsonify({"error": str(error)}), 500
        if saved is None:
            return jsonify({"error": "Saved model was not found."}), 404
        return jsonify({"model_id": model_id, "model": saved[1]})

    @blueprint.post("/models/<model_id>/infer")
    def infer_saved_model_api(model_id: str):
        try:
            saved = stored_model(model_id)
            if saved is None:
                return jsonify({"error": "Saved model was not found."}), 404
            payload = body()
            model = GraphicalModel(saved[1])
            result = model.infer(
                payload.get("query"),
                payload.get("evidence", {}),
                method=payload.get("method", "exact"),
                max_iterations=payload.get("max_iterations", 100),
            )
            return jsonify(result)
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

    return blueprint
