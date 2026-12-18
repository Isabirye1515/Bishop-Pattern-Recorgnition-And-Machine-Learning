"""Deterministic intent detection with optional structured Gemini integration."""

import re


INTENT_RULES = [
    ("COMPARE", ("compare", "versus", " difference between"), "model_comparison", ["model_comparison"]),
    ("FIT_MODEL", ("fit ", "train ", "training"), "regression", ["regression"]),
    ("EXPLAIN", ("explain", "what is", "why "), "learning", ["tutor"]),
    ("UNCERTAINTY", ("uncertainty", "confidence", "credible", "posterior"), "bayesian_inference", ["uncertainty"]),
    ("EXPORT", ("export", "download", "save model"), "model_management", ["export"]),
    ("VISUALIZE", ("show ", "plot ", "visualize", "distribution"), "visualization", ["visualization"]),
]


def detect_intent(message):
    text = (message or "").strip()
    lowered = text.lower()
    intent = "GENERAL_QUERY"
    domain = "general"
    required = ["tutor"]
    score = 0.25

    for candidate, phrases, candidate_domain, capabilities in INTENT_RULES:
        if any(phrase in lowered for phrase in phrases):
            intent = candidate
            domain = candidate_domain
            required = capabilities
            score = 0.82
            break

    if "gaussian" in lowered:
        domain = "probability"
        required = list(dict.fromkeys(required + ["probability"]))
    if "neural" in lowered:
        domain = "neural_network"
        required = list(dict.fromkeys(required + ["neural_network"]))
    if "polynomial" in lowered:
        domain = "regression"
        required = list(dict.fromkeys(required + ["polynomial_regression"]))

    entities = {}
    feature_match = re.search(r"\bfeature\s+([A-Za-z0-9_]+)", lowered)
    if feature_match:
        entities["feature"] = feature_match.group(1)

    return {
        "intent": intent,
        "domain": domain,
        "confidence": score,
        "entities": entities,
        "required_capabilities": required,
        "missing_information": [],
        "requires_clarification": False,
    }

