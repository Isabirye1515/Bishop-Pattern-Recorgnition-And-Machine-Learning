import sys
from pathlib import Path

NEURAL_NETWORK_DIR = Path(__file__).resolve().parents[1] / "neural-network"
if str(NEURAL_NETWORK_DIR) not in sys.path:
    sys.path.insert(0, str(NEURAL_NETWORK_DIR))
