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
feed-forward network. It supports configurable depth and width, multi-output
regression, binary/multiclass/multilabel classification, minibatches, and
per-layer activations. The one-hidden-layer equations below are the special
case used by the Melbourne house-price example.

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
containing all layer weights and fitted preprocessing values. Make a prediction
with the same feature names used to train the model:

```bash
.venv/bin/python predict_melbourne.py experiments/output/melbourne_model.npz \
  '{"Rooms": 3, "Distance": 5, "Bedroom2": 3, "Bathroom": 2, "Car": 1, "Landsize": 200, "BuildingArea": 120, "YearBuilt": 2000, "Propertycount": 5000}'
```

Use `--model-path /path/to/model.npz` with the training command to choose a
different artifact location. The model implementation and artifact/preprocessing helpers live under
`neural-network/`. To import the artifact helper in a Python script, add that
directory to `PYTHONPATH` (for example, `PYTHONPATH=neural-network`).

Useful options include `--epochs`, `--hidden`, `--learning-rate`,
`--batch-size`, `--regularization`, `--seed`, and `--output`.

Run tests:

```bash
.venv/bin/python -m pytest -q
```

The Flask API provides:

- `POST /api/neural-network/train`
- `POST /api/neural-network/configure`
- `POST /api/neural-network/dataset`
- `POST /api/neural-network/dataset/from-csv`
- `POST /api/neural-network/step-trace`
- `POST /api/neural-network/predict`
- `POST /api/neural-network/evaluate`
- `GET /api/neural-network/loss`
- `GET /api/neural-network/hessian`
- `POST /api/neural-network/export`
- `GET /api/neural-network/models`
- `GET /api/neural-network/models/<model_id>`
- `GET /api/neural-network/models/<model_id>/test-rows`
- `POST /api/neural-network/models/<model_id>/predict`
- `POST /api/neural-network/models/<model_id>/evaluate`
- `POST /api/neural-network/mdn`

The Linear Models Studio provides regression and binary/multiclass
classification workflows at `/linear-models`. It uses NumPy implementations
for least squares, gradient-based regression, ridge regularization, polynomial
bases, logistic regression, and softmax classification. Linear model artifacts
use a `lin-` identifier inside the shared `modles/` folder and preserve the
selected feature/target order and preprocessing values.

Linear model endpoints:

- `GET /api/linear-models/features`
- `POST /api/linear-models/configure`
- `POST /api/linear-models/dataset`
- `POST /api/linear-models/dataset/from-csv`
- `POST /api/linear-models/train`
- `POST /api/linear-models/step-trace`
- `POST /api/linear-models/evaluate`
- `POST /api/linear-models/export`
- `GET /api/linear-models/models`
- `GET /api/linear-models/models/<model_id>`
- `GET /api/linear-models/models/<model_id>/test-rows`
- `POST /api/linear-models/models/<model_id>/predict`
- `POST /api/linear-models/models/<model_id>/evaluate`

The Graphical Models Studio at `/graphical-models` loads
`retail_sales_dataset.csv` by default. It excludes transaction/customer IDs from
model features, preserves the raw numeric columns, reports missing and invalid
values, derives optional month/weekday variables, and supports quantile or
equal-width discretization of Age, Price per Unit, and Total Amount. A
transaction-level identity check reports whether Total Amount equals Quantity
times Price per Unit. The studio offers empirical probability exercises,
leakage checks, manual Bayesian-network edges, greedy BIC structure search,
smoothed CPD learning, and comparison of model predictions with observed
frequencies. Learned dependencies are statistical descriptions, not causal
claims.

The discrete graphical-model core also supports Markov random fields and factor
graphs with data-derived unary/pairwise potentials, exact variable elimination
and partition functions, sum-product belief propagation, and log-domain
max-sum messages. Raw numeric values are retained for inspection; hybrid and
continuous-variable inference are future extensions. Exported graph definitions
are saved as JSON artifacts in the shared `modles/` folder and can be queried on
`/graphical-models/test`. The studio's tutor sends the selected graph and latest
inference state to the existing Gemini-backed `/api/chat` endpoint as context.

Graphical-model endpoints:

- `GET /api/graphical-models/examples`
- `POST /api/graphical-models/validate`
- `POST /api/graphical-models/infer`
- `POST /api/graphical-models/partition`
- `POST /api/graphical-models/max-sum`
- `POST /api/graphical-models/learn`
- `GET /api/graphical-models/dataset`
- `POST /api/graphical-models/dataset/prepare`
- `POST /api/graphical-models/dataset/exercises`
- `POST /api/graphical-models/dataset/learn`
- `POST /api/graphical-models/dataset/structure-learn`
- `POST /api/graphical-models/dataset/factor-model`
- `POST /api/graphical-models/dataset/compare`
- `POST /api/graphical-models/export`
- `GET /api/graphical-models/models`
- `GET /api/graphical-models/models/<model_id>`
- `POST /api/graphical-models/models/<model_id>/infer`

## Neo4j learning-guide knowledge graph

Docker Compose starts a Neo4j Community database and seeds it with the app's
learning map: all 14 PRML chapters, lessons and learning objectives,
prerequisite concepts and chapter links, app routes, and the four guided
workflows currently defined in the frontend. The seed uses stable IDs and
`MERGE`, so rerunning it is safe.

Start the stack from the repository root:

```bash
docker compose up -d --build
```

Open Neo4j Browser at <http://localhost:7474>. The local development login is
`neo4j` / `prml-guide-local`. Set `NEO4J_PASSWORD` in the root `.env` file
before starting the stack to use a different password; do not use the local
default in a public deployment. The database is persisted in the
`neo4j_data` Docker volume.

To rerun the idempotent seed after changing `neo4j/seed.cypher`, run:

```bash
docker compose run --rm neo4j-seed
```

Example queries:

```cypher
MATCH (g:Goal)-[s:HAS_STEP]->(step:GuideStep)-[:OPENS]->(page:AppPage)
RETURN g.title, s.order, step.title, page.route
ORDER BY g.title, s.order;
```

```cypher
MATCH (chapter:Chapter)-[:PREREQUISITE]->(prerequisite:Chapter)
RETURN chapter.number, chapter.title, prerequisite.number, prerequisite.title
ORDER BY chapter.number, prerequisite.number;
```

The backend receives `NEO4J_URI`, `NEO4J_USER`, and `NEO4J_PASSWORD` settings
for future graph-backed guidance. This seed is a curated knowledge graph; it
does not contain learner outcomes or a trained Bayesian recommender yet.

The React route `/neural-network` provides feature selection, training
configuration, loss, actual-versus-predicted plots, and test metrics.
For the built-in Melbourne CSV, it supports selecting any numeric input
columns, one or more numeric target columns, and an exact training-row count;
remaining eligible rows are divided between validation and test.
The `/neural-network/multidimensional` route configures arbitrary network
architectures and task types. Its Melbourne CSV mode lets users choose numeric
input/target columns and an exact training-row count; generated data remains
available for classification demonstrations. It visualizes layer activations,
input and hidden-activation Jacobians, Hessian curvature approximations, and
SGD, Momentum, and Adam updates. Requesting `paradigm: "bayesian"` in a step trace
also returns a Laplace predictive covariance estimate. Export saves the
versioned `.npz` model (including its held-out test split) in the project
`modles/` directory and still downloads a ZIP with an inference example. The
export response includes the saved identifier in its `X-Model-Id` header.
Docker Compose mounts this directory into the backend container so exported
models persist on the host. The `/neural-network/test` page lists saved
artifacts and tests them through the saved-model APIs.
On the test page, selecting a held-out row fills the exact saved feature fields
and shows its known target values; after prediction, the page calculates the
per-target prediction error against those answers.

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

