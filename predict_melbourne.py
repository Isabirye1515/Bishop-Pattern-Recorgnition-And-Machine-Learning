"""Run predictions from a saved Melbourne house-price model artifact."""

from __future__ import annotations

import argparse
import json

import numpy as np
import pandas as pd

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
    standardized = model.predict(preprocessor.transform_features(frame)).reshape(-1)
    prediction = preprocessor.inverse_transform_target(standardized)[0]
    if not np.isfinite(prediction):
        raise ValueError("Model produced a non-finite prediction.")
    print(json.dumps({
        "target": metadata["target_name"],
        "prediction": float(prediction),
    }))


if __name__ == "__main__":
    main()
