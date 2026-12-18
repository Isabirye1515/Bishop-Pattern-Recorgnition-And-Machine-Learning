# Repository Capability Inventory

This inventory records capabilities found in the source. Status is based on repository implementation, not the intended platform roadmap.

| Name | Purpose | Implementation | API | Frontend | Status | Executable workflow |
|---|---|---|---|---|---|---|
| Distribution Explorer | Marginal and conditional distribution inspection | `app.py`, `guassian.py`, `bishop_distributions.py` | `/api/distribution/features`, `/api/distribution/marginal`, `/api/distribution/conditional` | Gaussian explorer | Implemented | Feature discovery is executable |
| Bernoulli/Beta Bayes | Posterior curves for a binary/thresholded price feature | `binomial.py` | `/api/bernoulli-bayes` | Binomial graph | Implemented | Registered, parameters required |
| Multinomial distribution | Categorical frequency/distribution analysis | `multinomial.py` | `/api/multinomial` | Multinomial graph | Implemented | Registered, parameters required |
| Polynomial regression | Polynomial fitting and generalization experiment | `coefficients.py` | `/api/polynomial-fit`, `/api/chapter1/experiment` | Polynomial fit graph | Implemented | `/api/polynomial-fit` generic execution |
| Gaussian MLE | Estimate Gaussian mean and variance | `bishop_distributions.py` | `/api/chapter2/gaussian-mle` | Chapter workspace | Implemented | Registered |
| Multivariate Gaussian summary | Covariance/correlation summary | `bishop_distributions.py` | `/api/chapter2/multivariate-gaussian` | Chapter workspace | Implemented | Registered |
| Linear models | Linear-model training/evaluation workflows | `linear_models/` | `/api/linear-models/*` | Linear Models Studio | Implemented | Blueprint-specific orchestration needed |
| Graphical models | Graphical-model and retail workflows | `graphical_models/` | `/api/graphical-models/*` | Graphical Models Studio | Implemented | Blueprint-specific orchestration needed |
| Neural Network Studio | Configure, train, evaluate, visualize, and export networks | `app.py`, `neural-network/` | `/api/neural-network/*` | Neural Network Studio | Implemented | Blueprint-specific stateful orchestration needed |
| Hessian analysis | Hessian and Hessian-vector-product analysis | `neural-network/hessian.py` | `/api/neural-network/hessian` | Network studio | Implemented | Requires trained state |
| Mixture Density Network | Conditional mixture-density prediction | `neural-network/mixture_density_network.py` | `/api/neural-network/mdn` | Multidimensional studio | Implemented | Generic execution registered |
| Gemini tutor/chat | Repository learning companion | `app.py`, `/api/chat` | `/api/chat` | Tutor chat | Implemented when Gemini is configured | External-service workflow |

Additional repository modules include coefficient utilities, preprocessing, neural-network artifacts, and experiments. Their public exposure should be added through capability review rather than inferred from filenames.
