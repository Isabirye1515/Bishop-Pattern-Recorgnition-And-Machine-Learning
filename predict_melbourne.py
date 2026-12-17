"""Run predictions from a saved Melbourne house-price model artifact."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

NEURAL_NETWORK_DIR = Path(__file__).resolve().parent / "neural-network"
if str(NEURAL_NETWORK_DIR) not in sys.path:
    sys.path.insert(0, str(NEURAL_NETWORK_DIR))

from neural_network_artifact import load_model_artifact


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", help="Path to the saved .npz model artifact")
    parser.add_argument(
        "input",
        help='JSON object with feature values, e.g. \'{"Rooms": 3, "Distance": 5}\'',
    )
    args = parser.parse_args()

    model, preprocessor, metadata = load_model_artifact(args.model)
    values = json.loads(args.input)
    if not isinstance(values, dict):
        parser.error("input must be a JSON object with feature names and values.")
    missing = [name for name in preprocessor.feature_names if name not in values]
    if missing:
        parser.error(f"Missing features required by this model: {missing}")

    frame = pd.DataFrame([values])
    probabilities = model.predict(preprocessor.transform_features(frame))
    if not np.isfinite(probabilities).all():
        raise ValueError("Model produced a non-finite prediction.")
    if model.task_type == "regression":
        prediction = preprocessor.inverse_transform_target(probabilities)[0]
        result = {
            "target": metadata["target_name"],
            "prediction": (
                float(prediction[0]) if np.ndim(prediction) else float(prediction)
            ) if np.asarray(prediction).size == 1 else np.asarray(prediction).tolist(),
        }
    elif model.task_type == "multiclass_classification":
        result = {
            "probabilities": probabilities[0].tolist(),
            "predicted_class": int(np.argmax(probabilities[0])),
        }
    elif model.task_type == "binary_classification":
        result = {
            "probability": float(probabilities[0, 0]),
            "predicted_class": int(probabilities[0, 0] >= 0.5),
        }
    else:
        result = {
            "probabilities": probabilities[0].tolist(),
            "predicted_labels": (probabilities[0] >= 0.5).astype(int).tolist(),
        }
    print(json.dumps(result))


if __name__ == "__main__":
    main()
