"""Flask API for repository-wide workflow intelligence."""

import re
import uuid

from flask import Blueprint, current_app, jsonify, request

from .capability_registry import CAPABILITIES, get_capability
from .intent_detector import detect_intent


EXECUTIONS = {}


def create_workflow_blueprint():
    blueprint = Blueprint("workflow_intelligence", __name__, url_prefix="/api")

    @blueprint.post("/intelligence/intent")
    def intelligence_intent():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or not isinstance(payload.get("message"), str):
            return jsonify({"error": "A JSON message string is required."}), 400
        message = payload["message"].strip()
        if not message:
            return jsonify({"error": "message must not be empty."}), 400
        if len(message) > 4000:
            return jsonify({"error": "message must be 4000 characters or fewer."}), 400
        return jsonify({"intent": detect_intent(message)})

    @blueprint.post("/intelligence/route")
    def intelligence_route():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "A JSON request body is required."}), 400
        intent = payload.get("intent")
        if isinstance(intent, str):
            intent = detect_intent(intent)
        if not isinstance(intent, dict) or not isinstance(intent.get("intent"), str):
            return jsonify({"error": "A valid intent object or intent string is required."}), 400

        text = str(payload.get("message", "")).lower()
        domain = intent.get("domain", "general")
        context = payload.get("context", {})
        context_path = context.get("path", "") if isinstance(context, dict) else ""
        context_domain = None
        if context_path.startswith("/neural-network"):
            context_domain = "neural_network"
        elif context_path.startswith("/linear-models"):
            context_domain = "regression"
        elif context_path.startswith("/graphical-models"):
            context_domain = "graphical_models"
        elif context_path in {"/guassian", "/polynomial-fit"}:
            context_domain = "probability" if context_path == "/guassian" else "regression"

        candidates = [item for item in CAPABILITIES if item["domain"] in {domain, "general"}]
        if "gaussian" in text or domain == "probability":
            candidates = [item for item in CAPABILITIES if item["domain"] == "probability"]
        if "polynomial" in text or "regression" in text:
            candidates = [item for item in CAPABILITIES if item["domain"] == "regression"]
        if "neural" in text:
            candidates = [item for item in CAPABILITIES if item["domain"] == "neural_network"]
        if not candidates:
            candidates = list(CAPABILITIES)
        if context_domain and domain in {"general", "learning"}:
            contextual = [item for item in candidates if item["domain"] == context_domain]
            other = [item for item in candidates if item["domain"] != context_domain]
            candidates = contextual + other

        capability_inputs = {
            "graphical_models": [
                "Model type",
                "Variables and states",
                "Edges or structure",
                "Training records or external-model specification",
            ],
            "linear_models": ["Dataset", "Target", "Features", "Training configuration"],
            "neural_network": ["Dataset", "Features", "Target", "Network configuration"],
            "distribution_explorer": ["Dataset or feature", "Selected columns"],
            "polynomial_regression": ["Dataset", "Feature", "Target", "Polynomial degree"],
        }

        topic_routes = []
        graphical_request = "graphical" in text or "bayesian network" in text
        if text and not graphical_request:
            with current_app.test_client() as client:
                topic_response = client.get("/api/knowledge/topics")
                topic_payload = topic_response.get_json(silent=True) or {}
            generic_words = {"model", "models", "data", "train", "training", "learn", "learning"}
            words = [
                word for word in re.findall(r"[a-z0-9]+", text)
                if len(word) >= 3 and word not in generic_words
            ]
            for topic in topic_payload.get("topics", []):
                searchable = " ".join([
                    str(topic.get("title", "")),
                    str(topic.get("theory", "")),
                    str(topic.get("chapter_title", "")),
                ]).lower()
                if any(word in searchable for word in words):
                    topic_routes.append({
                        "id": topic["id"],
                        "name": topic["title"],
                        "purpose": f"Chapter {topic['chapter_number']}: {topic['chapter_title']}",
                        "domain": "chapter_topic",
                        "route": f"/chapters/{topic['chapter_number']}/topics/{topic['id']}",
                        "chapter_id": topic["chapter_id"],
                        "required_inputs": [
                            "Learning goal or question",
                            "Optional dataset or parameters for the experiment",
                        ],
                    })

        if graphical_request:
            candidates = [
                {
                    **item,
                    "required_inputs": capability_inputs.get(item["id"], [
                        "Relevant data or model parameters",
                        "Desired output",
                    ]),
                }
                for item in CAPABILITIES
                if item["id"] == "graphical_models"
            ]

        if not topic_routes:
            candidates = [
                {
                    **candidate,
                    "required_inputs": capability_inputs.get(candidate["id"], [
                        "Relevant data or model parameters",
                        "Desired output",
                    ]),
                }
                for candidate in candidates[:10]
            ]
        else:
            candidates = []

        return jsonify({
            "intent": intent,
            "routes": topic_routes[:8] or candidates[:10],
            "requires_clarification": not topic_routes and not candidates,
        })

    @blueprint.get("/capabilities")
    def capabilities():
        domain = request.args.get("domain")
        items = CAPABILITIES
        if domain:
            items = [item for item in items if item["domain"] == domain]
        return jsonify({"capabilities": items, "count": len(items)})

    @blueprint.get("/capabilities/<capability_id>")
    def capability_detail(capability_id):
        item = get_capability(capability_id)
        if item is None:
            return jsonify({"error": "Capability not found."}), 404
        return jsonify(item)

    @blueprint.post("/workflows/execute")
    def execute_workflow():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "A JSON request body is required."}), 400
        capability_id = payload.get("capability_id")
        item = get_capability(capability_id) if isinstance(capability_id, str) else None
        if item is None:
            return jsonify({"error": "Unknown capability_id."}), 400
        if not item["executable"]:
            return jsonify({
                "error": "This capability is registered but is not safe for generic execution.",
                "capability": item,
            }), 409

        execution_id = str(uuid.uuid4())
        parameters = payload.get("parameters", {})
        if not isinstance(parameters, dict):
            return jsonify({"error": "parameters must be an object."}), 400

        method = item["method"]
        endpoint = item["endpoint"]
        with current_app.test_client() as client:
            if method == "GET":
                response = client.get(endpoint, query_string=parameters)
            else:
                response = client.post(endpoint, json=parameters)
            result = response.get_json(silent=True)
            if result is None:
                result = {"raw": response.get_data(as_text=True)}

        status = "completed" if 200 <= response.status_code < 300 else "failed"
        EXECUTIONS[execution_id] = {
            "execution_id": execution_id,
            "capability_id": capability_id,
            "status": status,
            "http_status": response.status_code,
            "result": result,
        }
        return jsonify(EXECUTIONS[execution_id]), 202 if status == "completed" else 502

    @blueprint.get("/workflows/status/<execution_id>")
    def workflow_status(execution_id):
        execution = EXECUTIONS.get(execution_id)
        if execution is None:
            return jsonify({"error": "Execution not found."}), 404
        return jsonify(execution)

    @blueprint.post("/workflows/cancel/<execution_id>")
    def workflow_cancel(execution_id):
        execution = EXECUTIONS.get(execution_id)
        if execution is None:
            return jsonify({"error": "Execution not found."}), 404
        if execution["status"] == "completed":
            return jsonify({"error": "Completed executions cannot be cancelled."}), 409
        execution["status"] = "cancelled"
        return jsonify(execution)

    @blueprint.post("/intelligence/recommend")
    def recommend():
        payload = request.get_json(silent=True)
        message = payload.get("message", "") if isinstance(payload, dict) else ""
        intent = detect_intent(message)
        domain = intent["domain"]
        recommendations = [item for item in CAPABILITIES if item["domain"] == domain]
        if not recommendations:
            recommendations = CAPABILITIES[:3]
        return jsonify({"intent": intent, "recommendations": recommendations})

    @blueprint.post("/tutor/chat")
    def tutor_chat_alias():
        return jsonify({
            "answer": "The repository tutor is available through /api/chat.",
            "redirect": "/api/chat",
        })

    return blueprint

