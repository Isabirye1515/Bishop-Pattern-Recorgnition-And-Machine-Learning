<img width="1790" height="953" alt="Screenshot From 2026-12-18 20-38-17" src="https://github.com/user-attachments/assets/0c0692f9-4060-4656-8f9c-6041b9a14469" />




# Bishop Pattern Recognition and Machine Learning

This repository contains a Flask and React implementation of PRML concepts,
interactive mathematical laboratories, linear and neural-network studios,
graphical-model tools, repository-wide guidance, and a Neo4j-backed learning
knowledge graph.

## Main features

- Chapter 1-14 learning workspace and topic detail
- Bishop PDF access from `/learn`
- Neural-network, linear-model, and graphical-model studios
- Saved-model testers for neural, linear, and graphical models
- Interactive polynomial, maximum-likelihood, and probability-distribution labs
- Repository-wide intent/routing guidance
- Neo4j-backed chapters, topics, concepts, goals, and prerequisites
- Gemini/Google AI Studio tutor integration
- Context-aware guidance and optional page-guide assistance

### Interactive chart labs

- `/scatter-graph`: plot univariate numeric/categorical distributions,
  numeric associations with optional category stratification, numeric outcomes
  by category, or categorical cross-tabs.
- `/polynomial-fit`: fit one-input curves or polynomials with up to five
  inputs; the multivariate view plots a slice over one feature while you set
  the values of the other inputs, and reports standardized coefficients.
- `/maximum-likelihood`: adjust the univariate Gaussian mean and variance, or
  inspect a bivariate Gaussian's observations, covariance, and 95% contour.
- `/guassian`: explore empirical marginal/conditional distributions and plot
  Gaussian, Gamma, Beta, Poisson, Binomial, Bernoulli, and Dirichlet curves
  from explicit parameters.
- `/multinomial`: compare category probabilities with Dirichlet posterior
  means and adjust the symmetric prior concentration.

## Quick start

The supported stack startup is Docker Compose.

```bash
cd Bishop-Pattern-Recorgnition-And-Machine-Learning
./scripts/bootstrap-local.sh
```

The bootstrap script copies `.env.example` to `.env` only when `.env` is
missing, then starts Neo4j, seed, backend, and frontend. Runtime `.env` has
restricted permissions.

If Docker Compose is not available or the script cannot be executed:

```bash
chmod 600 .env
cp -n .env.example .env
docker compose up -d --build neo4j neo4j-seed backend frontend
```

Application URLs:

- React frontend: <http://localhost:5173>
- Flask backend: <http://localhost:5000>
- Neo4j HTTP/browser: <http://localhost:7474>
- Neo4j Bolt port (administration/seed): `localhost:7687`

`/learn` opens the bundled Bishop PDF in the browser.

## Environment setup

`.env.example` and `example.env` are read-only templates in the repository.
They contain local-development database defaults and empty AI key fields.
The runtime `.env` is ignored and is created from the template.

```dotenv
NEO4J_USERNAME=prmlDb
NEO4J_PASSWORD=prmlPRML!
NEO4J_DATABASE=neo4j
NEO4J_URI=http://neo4j:7474
NEO4J_HTTP_URI=http://neo4j:7474
GEMINI_API_KEY=
GOOGLE_API_KEY=
```

Do not commit `.env` or real credentials. Treat passwords placed in a tracked
template as public. The local password in the template is appropriate only for
a disposable local development database.

Neo4j HTTP is used for application knowledge-graph queries. Neo4j Bolt remains
available for the seed/administration container and browser tooling.

### Existing Neo4j volume

Changing `.env` does not change credentials stored in an existing Neo4j data
volume. If the volume was initialized with different credentials, update the
Neo4j account explicitly or create a fresh local volume. Do not automatically
delete `neo4j_data` in production or when the database contains important data.

To seed or rerun the learning graph:

```bash
docker compose run --rm neo4j-seed
```

## Gemini / Google API key

Create a key in Google AI Studio. Open the account-menu **API key settings**
dialog in the app and enter the key.

The configuration endpoint saves the entered key to both:

- `GEMINI_API_KEY`
- `GOOGLE_API_KEY`

The key is activated in the running backend process immediately. For a
container environment refresh, copy and run this command in the repository root:

```bash
./scripts/refresh-api-key.sh
```

The refresh script recreates backend/frontend with the runtime environment.
The UI provides copy functionality for this command.

Alternatively, set keys manually:

```dotenv
GEMINI_API_KEY=your_key
GOOGLE_API_KEY=your_key
```

Never commit the key or paste it into source files. The key can also be
refreshed manually:

```bash
docker compose up -d --force-recreate backend frontend
```

Test the chat endpoint:

```bash
curl -X POST http://localhost:5000/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Reply with OK","history":[],"concept":"connectivity test","studio_context":""}'
```

## Neo4j knowledge graph

The seed script adds Chapters 1-14, concepts, topics, lessons, objectives,
prerequisites, math tools, algorithms, analogies, app routes, and user tasks.

Browser examples:

```cypher
MATCH (goal:Goal)-[step:HAS_STEP]->(guideStep:GuideStep)-[:OPENS]->(page:AppPage)
RETURN goal.title, step.order, guideStep.title, page.route
ORDER BY goal.title, step.order;
```

```cypher
MATCH (chapter:Chapter)-[:PREREQUISITE]->(prerequisite:Chapter)
RETURN chapter.number, chapter.title,
       prerequisite.number, prerequisite.title
ORDER BY chapter.number, prerequisite.number;
```

Knowledge Graph API:

- `GET /api/knowledge/status`
- `GET /api/knowledge/chapters`
- `GET /api/knowledge/topics`
- `GET /api/knowledge/goals`

## Learning workspace

- `/chapters/1` through `/chapters/14`: chapter workspace
- `/chapters/<number>/topics/<topic-id>`: topic workspace

Each seeded topic can expose overview, theory, experiment, assessment, key
ideas, examples, misconceptions, and related concepts.

Context guidance is opt-in from the account menu. When enabled, the shared
Repository Intelligence drawer opens relevant page guides based on the current
route.

## Studios and testing pages

### Neural networks

- Studio: `/neural-network`
- Multidimensional studio: `/neural-network/multidimensional`
- Tester: `/neural-network/test`

The implementation supports manual NumPy feed-forward networks, backpropagation,
configuration, training, Hessian analysis, and mixture density networks.

### Linear models

- Linear Models: `/linear-models`
- Regression: `/linear-models/regression`
- Classification: `/linear-models/classification`
- Tester: `/linear-models/test`

The Linear Models Studio supports NumPy regression/classification workflows,
CSV loading, training, export, held-out testing, and evaluation.

### Graphical models

- Studio: `/graphical-models`
- Tester: `/graphical-models/test`

The Graphical Models Studio supports Bayesian networks, Markov random fields,
factor graphs, retail-dataset preparation, structure learning, inference,
saved-model export/import, and testing.

Neo4j seed knowledge and observed graphical-model training data are separate:
the knowledge graph describes chapters and concepts, while a CSV/records
dataset is required for empirical graphical-model learning.

## Local non-Docker development

Frontend:

```bash
cd prml-into
npm install
npm run dev
```

The Vite `/api` proxy defaults to `http://127.0.0.1:5000`. Override it with
`VITE_API_PROXY_TARGET` when the backend is hosted elsewhere; Docker Compose
sets it to `http://backend:5000`.

Backend virtual environment:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

The Vite proxy may target Docker's `backend` service name; for host-only Vite
development, configure `vite.config.ts` to proxy `/api` to
`http://localhost:5000`, or run the frontend through Docker Compose.

## Tests

Backend:

```bash
.venv/bin/python -m pytest -q
```

Frontend:

```bash
cd prml-into
env -u NODE_OPTIONS npm run build
```

GitHub Actions runs the same backend test suite and frontend production build
on pushes and pull requests through
[`.github/workflows/tests.yml`](/home/elijah/Bishop-Pattern-Recorgnition-And-Machine-Learning/.github/workflows/tests.yml).

## Repository layout

- `app.py`: Flask application and core APIs
- `workflow/`: intent, routing, capability registry, and HTTP Neo4j integration
- `neo4j/`: seed and bootstrap scripts
- `linear_models/`: linear-model implementation and API
- `graphical_models/`: graphical-model implementation and API
- `neural-network/`: NumPy neural-network implementations
- `prml-into/`: React frontend
- `scripts/`: local bootstrap and API-key refresh scripts
- `.env.example`, `example.env`: environment templates

## Security

- Never commit `.env`, real API keys, database passwords, or generated secrets.
- Neo4j data and runtime credentials should be environment-specific.
- Docker/local credentials are development defaults, not production controls.
- The UI/API configuration endpoints should remain local-only or behind
  authentication/authorization before exposed beyond a trusted environment.
