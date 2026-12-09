<img width="1863" height="888" alt="Screenshot From 2026-09-15 20-53-41" src="https://github.com/user-attachments/assets/03f80e6b-5955-40a1-a32b-feb50c164613" />

## Bishop Pattern Recorgnition And Machine Learning
Clone this repository from your forked branch
> cd prml-into <br/>

Run the packages install commander
> npm install <br/>

Then run Docker build
>cd ..

> docker compose up -d --build

The root Docker image builds and serves the React app together with the Flask
API. When deploying that image, the app is available at `/`; Flask API routes
remain under `/api/` and are served by Gunicorn.

To run the examples provided to show an estimation for the price of the first item in the dataset
> docker  exec -it prml-intro-backend-1 bash

 then

## Chapter 5 - Neural Networks

The project includes a manual NumPy implementation of a Bishop Chapter 5
two-layer feed-forward network for Melbourne house-price regression.

The network uses:

$$
A^{(1)} = XW^{(1)} + b^{(1)}, \qquad
Z^{(1)} = \tanh(A^{(1)})
$$

$$
Y = Z^{(1)}W^{(2)} + b^{(2)}
$$

Training minimizes the mean half sum-of-squares error:

$$
E = \frac{1}{2N}\sum_n(y_n-t_n)^2
$$

Backpropagation is implemented directly:

$$
\delta^{(2)} = Y-T,\qquad
\delta^{(1)}=(\delta^{(2)}(W^{(2)})^T)\odot(1-(Z^{(1)})^2)
$$

The implementation also includes weight decay
$(E_R=E+\frac{\lambda}{2}\sum_l|W^{(l)}|^2)$,
gradient checking, a practical finite-difference Hessian, and a separate
Mixture Density Network for conditional Gaussian mixtures.

Run the Melbourne experiment:

```bash
.venv/bin/python experiments/melbourne_regression.py
```

Training saves a portable `experiments/output/melbourne_model.npz` artifact
containing the network weights and the fitted preprocessing values. Make a
prediction with the same feature names used to train the model:

```bash
.venv/bin/python predict_melbourne.py experiments/output/melbourne_model.npz \
  '{"Rooms": 3, "Distance": 5, "Bedroom2": 3, "Bathroom": 2, "Car": 1, "Landsize": 200, "BuildingArea": 120, "YearBuilt": 2000, "Propertycount": 5000}'
```

Use `--model-path /path/to/model.npz` with the training command to choose a
different artifact location. The artifact can be loaded with
`neural_network_artifact.load_model_artifact` for prediction from Python.

Useful options include `--epochs`, `--hidden`, `--learning-rate`,
`--batch-size`, `--regularization`, `--seed`, and `--output`.

Run tests:

```bash
.venv/bin/python -m pytest -q
```

The Flask API provides:

- `POST /api/neural-network/train`
- `POST /api/neural-network/predict`
- `POST /api/neural-network/evaluate`
- `GET /api/neural-network/loss`
- `GET /api/neural-network/hessian`
- `POST /api/neural-network/mdn`

The React route `/neural-network` provides feature selection, training
configuration, loss, actual-versus-predicted plots, and test metrics.
Bayesian neural-network treatment from Bishop section 5.7 is intentionally
not implemented in this stage.
 
>python3 bayes_prediction.py or python3 poly_prediction.py

## Google AI Studio API key setup

1. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. In the repository root, create or edit `.env` and add:

   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

   Replace the placeholder with your key. Do not commit the key. The backend
   also accepts `GOOGLE_API_KEY` if that is the variable name you already use.

### Use the key with the web chatbot

The chatbot sends requests to the Flask backend, which reads the key from the
repository-root `.env`. The key is not needed in the frontend or in
`prml-into/.env`. Build and start the backend with:

```bash
docker compose up -d --build backend
```

### Optional: run `llm.py` locally

`llm.py` runs on your local machine and sends requests to Google AI Studio; it
does not train or run a model locally. Install its dependencies if needed and
run it from the repository root:

```bash
python3 -m pip install google-genai python-dotenv
python3 llm.py
```

The `.env` file is ignored by Git. Keep your API key private and do not paste
it into source files.

