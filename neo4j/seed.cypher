CREATE CONSTRAINT goal_id IF NOT EXISTS
FOR (node:Goal) REQUIRE node.id IS UNIQUE;
CREATE CONSTRAINT guide_step_id IF NOT EXISTS
FOR (node:GuideStep) REQUIRE node.id IS UNIQUE;
CREATE CONSTRAINT chapter_id IF NOT EXISTS
FOR (node:Chapter) REQUIRE node.id IS UNIQUE;
CREATE CONSTRAINT lesson_id IF NOT EXISTS
FOR (node:Lesson) REQUIRE node.id IS UNIQUE;
CREATE CONSTRAINT page_route IF NOT EXISTS
FOR (node:AppPage) REQUIRE node.route IS UNIQUE;
CREATE CONSTRAINT objective_id IF NOT EXISTS
FOR (node:LearningObjective) REQUIRE node.id IS UNIQUE;
CREATE CONSTRAINT concept_name IF NOT EXISTS
FOR (node:Concept) REQUIRE node.name IS UNIQUE;

UNWIND [
  {
    id: "train-neural-network",
    title: "Train and export a neural network",
    description: "Choose data and targets, train a network, then export it for reuse."
  },
  {
    id: "explore-graphical-model",
    title: "Build and query a graphical model",
    description: "Create graph vertices and edges, then calculate a probability."
  },
  {
    id: "train-linear-regression",
    title: "Train a linear regression model",
    description: "Configure regression data, train a model, and review its predictions."
  },
  {
    id: "train-linear-classifier",
    title: "Train a linear classification model",
    description: "Configure class labels, train a classifier, and inspect its evaluation."
  }
] AS row
MERGE (goal:Goal {id: row.id})
SET goal.title = row.title,
    goal.description = row.description;

UNWIND [
  {
    id: "train-neural-network:1",
    goalId: "train-neural-network",
    order: 1,
    title: "Configure and train",
    page: "Multidimensional Network Studio",
    route: "/neural-network/multidimensional",
    instructions: "Choose a dataset. For Melbourne data, select one or more Input features, Target columns, and the number of training rows. Set the task and epochs before training.",
    control: "Configure & train"
  },
  {
    id: "train-neural-network:2",
    goalId: "train-neural-network",
    order: 2,
    title: "Inspect and export",
    page: "Multidimensional Network Studio",
    route: "/neural-network/multidimensional",
    instructions: "Review the training and validation loss. Optionally select an optimizer and use a backward step to inspect parameter updates.",
    control: "Export model + inference"
  },
  {
    id: "train-neural-network:3",
    goalId: "train-neural-network",
    order: 3,
    title: "Test your exported model",
    page: "Neural Network Model Tester",
    route: "/neural-network/test",
    instructions: "Choose the exported model, select a test row, inspect its mapped input features, and run a prediction. If a target is available, compare the prediction with the answer.",
    control: "Select a model and run prediction"
  },
  {
    id: "explore-graphical-model:1",
    goalId: "explore-graphical-model",
    order: 1,
    title: "Choose a graph representation",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Select Bayesian network for directed arrows, Markov random field for undirected connections, or factor graph for variable-to-factor connections. You can also load a starter model.",
    control: "Representation"
  },
  {
    id: "explore-graphical-model:2",
    goalId: "explore-graphical-model",
    order: 2,
    title: "Create vertices and edges",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "In Build graph structure, add vertices with their states. Select endpoints and use Add edge. The canvas updates to show the structure.",
    control: "Add vertex / Add edge"
  },
  {
    id: "explore-graphical-model:3",
    goalId: "explore-graphical-model",
    order: 3,
    title: "Query and inspect the graph",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Choose a query variable and evidence states, then calculate the marginal. The result shows the probability for each state.",
    control: "Calculate marginal"
  },
  {
    id: "train-linear-regression:1",
    goalId: "train-linear-regression",
    order: 1,
    title: "Open regression",
    page: "Linear Regression Studio",
    route: "/linear-models/regression",
    instructions: "Choose a dataset, then select input features, the continuous target, and how many rows to use for training.",
    control: "Dataset / Input features / Target"
  },
  {
    id: "train-linear-regression:2",
    goalId: "train-linear-regression",
    order: 2,
    title: "Configure and train",
    page: "Linear Regression Studio",
    route: "/linear-models/regression",
    instructions: "Choose a model option and train. Review the predictions, metrics, and visualized fit.",
    control: "Configure & train"
  },
  {
    id: "train-linear-regression:3",
    goalId: "train-linear-regression",
    order: 3,
    title: "Export and test",
    page: "Linear Model Studio / Tester",
    route: "/linear-models/regression",
    instructions: "Export the trained model, then open the saved-model tester to select it and inspect predictions or evaluation metrics.",
    control: "Export model / Test saved models"
  },
  {
    id: "train-linear-regression:4",
    goalId: "train-linear-regression",
    order: 4,
    title: "Test the exported model",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Open the saved-model tester, select an exported model and test example, then inspect its prediction and evaluation metrics.",
    control: "Saved model / Evaluate"
  },
  {
    id: "train-linear-classifier:1",
    goalId: "train-linear-classifier",
    order: 1,
    title: "Open classification",
    page: "Linear Classification Studio",
    route: "/linear-models/classification",
    instructions: "Choose a dataset, select input features and a class-label target, and choose binary or multiclass classification.",
    control: "Dataset / Input features / Target"
  },
  {
    id: "train-linear-classifier:2",
    goalId: "train-linear-classifier",
    order: 2,
    title: "Configure and train",
    page: "Linear Classification Studio",
    route: "/linear-models/classification",
    instructions: "Train the classifier and inspect the class probabilities, metrics, and confusion matrix.",
    control: "Configure & train"
  },
  {
    id: "train-linear-classifier:3",
    goalId: "train-linear-classifier",
    order: 3,
    title: "Export and test",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Export the trained model, select it in the tester, and inspect predictions or evaluation metrics.",
    control: "Export model / Saved model / Evaluate"
  }
] AS row
MERGE (step:GuideStep {id: row.id})
SET step.order = row.order,
    step.title = row.title,
    step.instructions = row.instructions,
    step.control = row.control
WITH row, step
MATCH (goal:Goal {id: row.goalId})
MERGE (goal)-[:HAS_STEP {order: row.order}]->(step)
MERGE (page:AppPage {route: row.route})
SET page.name = row.page
MERGE (step)-[:OPENS]->(page);

UNWIND [
  {
    id: "chapter-1",
    number: 1,
    title: "Introduction",
    summary: "Pattern recognition, supervised learning, probability, model complexity, and generalization.",
    phase: "partial",
    objectives: [
      "Distinguish regression and classification.",
      "Interpret training and test error.",
      "Connect polynomial curve fitting to model complexity."
    ],
    prerequisites: ["Basic probability", "Functions and vectors", "Least squares"],
    equations: [
      "y(x,w)=sum(j=0..M) w_j x^j",
      "E(w)=1/2 sum(n=1..N) (y(x_n,w)-t_n)^2"
    ]
  },
  {
    id: "chapter-2",
    number: 2,
    title: "Probability Distributions",
    summary: "Probability densities, Gaussian models, conjugate inference, and nonparametric density estimation.",
    phase: "partial",
    objectives: [
      "Interpret marginal and conditional distributions.",
      "Estimate Gaussian parameters by maximum likelihood.",
      "Use conjugate priors for Bayesian updates."
    ],
    prerequisites: ["Elementary probability", "Expectation and variance", "Bayes' theorem"],
    equations: [
      "Gaussian density with mean mu and variance sigma^2",
      "p(w|x)=p(x|w)p(w)/p(x)"
    ]
  },
  {
    id: "chapter-3",
    number: 3,
    title: "Linear Models for Regression",
    summary: "Basis functions, least squares, regularization, Bayesian linear regression, and predictive distributions.",
    phase: "roadmap",
    objectives: [
      "Fit linear basis models",
      "Control complexity with regularization",
      "Quantify predictive uncertainty"
    ],
    prerequisites: ["Chapter 1", "Chapter 2", "Linear algebra"],
    equations: ["y(x,w)=w^T phi(x)"]
  },
  {
    id: "chapter-4",
    number: 4,
    title: "Linear Models for Classification",
    summary: "Discriminant functions, logistic regression, generative models, and probabilistic classification.",
    phase: "roadmap",
    objectives: [
      "Compare discriminative and generative classifiers",
      "Interpret posterior class probabilities",
      "Build multiclass models"
    ],
    prerequisites: ["Linear algebra", "Probability", "Chapter 3"],
    equations: ["p(C_k|x)=p(x|C_k)p(C_k)/p(x)"]
  },
  {
    id: "chapter-5",
    number: 5,
    title: "Neural Networks",
    summary: "Feed-forward networks, backpropagation, Hessians, regularization, and mixture density networks.",
    phase: "partial",
    objectives: [
      "Trace forward propagation",
      "Apply backpropagation",
      "Interpret Hessian information"
    ],
    prerequisites: ["Chapter 3", "Differentiation", "Matrix calculus"],
    equations: ["a_j=sum_i w_ji z_i", "delta_j=partial E_n / partial a_j"]
  },
  {
    id: "chapter-6",
    number: 6,
    title: "Kernel Methods",
    summary: "Dual representations, kernels, radial basis functions, and Gaussian processes.",
    phase: "roadmap",
    objectives: [
      "Construct positive-definite kernel matrices",
      "Interpret Gaussian-process predictions"
    ],
    prerequisites: ["Linear algebra", "Chapter 3", "Gaussian distributions"],
    equations: ["k(x,x')=phi(x)^T phi(x')"]
  },
  {
    id: "chapter-7",
    number: 7,
    title: "Sparse Kernel Machines",
    summary: "Maximum-margin classifiers, support vector machines, and relevance vector machines.",
    phase: "roadmap",
    objectives: [
      "Interpret separating margins",
      "Identify support or relevance vectors",
      "Compare sparse solutions"
    ],
    prerequisites: ["Chapter 6", "Quadratic optimization"],
    equations: ["t_n y(x_n)>0"]
  },
  {
    id: "chapter-8",
    number: 8,
    title: "Graphical Models",
    summary: "Bayesian networks, conditional independence, Markov random fields, and factor graphs.",
    phase: "roadmap",
    objectives: [
      "Represent a directed probabilistic model",
      "Interpret conditional independence",
      "Perform basic inference"
    ],
    prerequisites: ["Probability", "Bayes' theorem"],
    equations: ["p(x)=product_k p(x_k|pa_k)"]
  },
  {
    id: "chapter-9",
    number: 9,
    title: "Mixture Models and EM",
    summary: "K-means, Gaussian mixtures, latent variables, and expectation maximization.",
    phase: "roadmap",
    objectives: [
      "Separate the E-step and M-step",
      "Interpret mixture responsibilities",
      "Select complexity"
    ],
    prerequisites: ["Chapter 2", "Maximum likelihood"],
    equations: ["p(x)=sum_k pi_k N(x|mu_k,Sigma_k)"]
  },
  {
    id: "chapter-10",
    number: 10,
    title: "Approximate Inference",
    summary: "Variational inference, mean-field methods, local bounds, and expectation propagation.",
    phase: "roadmap",
    objectives: [
      "Construct a variational lower bound",
      "Interpret mean-field factorization"
    ],
    prerequisites: ["Chapters 8 and 9", "Kullback-Leibler divergence"],
    equations: ["ln p(x)=L(q)+KL(q||p)"]
  },
  {
    id: "chapter-11",
    number: 11,
    title: "Sampling Methods",
    summary: "Monte Carlo, rejection sampling, importance sampling, MCMC, and Gibbs sampling.",
    phase: "roadmap",
    objectives: [
      "Estimate expectations with samples",
      "Interpret rejection and importance methods",
      "Diagnose Markov-chain sampling"
    ],
    prerequisites: ["Probability", "Monte Carlo intuition"],
    equations: ["E[f] approximately equals (1/L) sum_l f(z_l)"]
  },
  {
    id: "chapter-12",
    number: 12,
    title: "Continuous Latent Variables",
    summary: "PCA, probabilistic PCA, factor analysis, ICA, and latent representations.",
    phase: "roadmap",
    objectives: [
      "Project data onto principal components",
      "Interpret explained variance",
      "Reconstruct from latent coordinates"
    ],
    prerequisites: ["Eigenvalues", "Covariance matrices", "Chapters 2 and 9"],
    equations: ["x=Wz+mu+epsilon", "S u_i=lambda_i u_i"]
  },
  {
    id: "chapter-13",
    number: 13,
    title: "Sequential Data",
    summary: "Markov models, hidden Markov models, Kalman filters, and state-space models.",
    phase: "roadmap",
    objectives: [
      "Interpret transition matrices",
      "Apply forward and Viterbi inference",
      "Estimate latent state sequences"
    ],
    prerequisites: ["Probability", "Dynamic programming", "Chapter 8"],
    equations: ["p(x_1:N)=p(x_1) product(n=2..N) p(x_n|x_(n-1))"]
  },
  {
    id: "chapter-14",
    number: 14,
    title: "Combining Models",
    summary: "Bayesian model averaging, committees, boosting, decision trees, and conditional mixtures.",
    phase: "roadmap",
    objectives: [
      "Compare individual and combined predictions",
      "Interpret model weighting",
      "Analyze ensemble uncertainty"
    ],
    prerequisites: ["Earlier regression and classification chapters"],
    equations: ["p(y|x)=sum_m p(y|x,m)p(m)"]
  }
] AS row
MERGE (chapter:Chapter {id: row.id})
SET chapter.number = row.number,
    chapter.title = row.title,
    chapter.summary = row.summary,
    chapter.phase = row.phase,
    chapter.objectives = row.objectives,
    chapter.prerequisites = row.prerequisites,
    chapter.keyEquations = row.equations;

UNWIND [
  {chapterId: "chapter-1", title: "Polynomial curve fitting", description: "Fit increasingly complex polynomial models.", mode: "explore", route: "/polynomial-fit"},
  {chapterId: "chapter-1", title: "Maximum likelihood", description: "Connect squared error to Gaussian-noise likelihood.", mode: "derive", route: "/maximum-likelihood"},
  {chapterId: "chapter-1", title: "Overfitting", description: "Compare training and test behavior as degree increases.", mode: "practice"},
  {chapterId: "chapter-2", title: "Gaussian explorer", description: "Explore mean and variance on Melbourne features.", mode: "explore", route: "/guassian"},
  {chapterId: "chapter-2", title: "Bernoulli and beta", description: "Update binary-price beliefs from observed data.", mode: "explore", route: "/binomial-graph"},
  {chapterId: "chapter-2", title: "Multinomial distribution", description: "Estimate categorical property frequencies.", mode: "explore", route: "/multinomial"},
  {chapterId: "chapter-3", title: "Polynomial and basis fitting", description: "Examine basis-function regression.", mode: "explore", route: "/polynomial-fit"},
  {chapterId: "chapter-4", title: "Classification roadmap", description: "Relate discrimination and posterior probabilities.", mode: "learn"},
  {chapterId: "chapter-5", title: "Melbourne neural-network laboratory", description: "Train and inspect a Bishop-style network.", mode: "explore", route: "/neural-network"},
  {chapterId: "chapter-6", title: "Kernel laboratory", description: "Plan a kernel-matrix and Gaussian-process experiment.", mode: "explore"},
  {chapterId: "chapter-7", title: "Margin laboratory", description: "Explore support-vector geometry.", mode: "explore"},
  {chapterId: "chapter-8", title: "Graphical-model builder", description: "Represent variables and conditional distributions.", mode: "explore", route: "/graphical-models"},
  {chapterId: "chapter-9", title: "Mixture laboratory", description: "Follow responsibility and parameter updates.", mode: "explore"},
  {chapterId: "chapter-10", title: "Variational approximation", description: "Compare exact and approximate distributions.", mode: "explore"},
  {chapterId: "chapter-11", title: "Sampling laboratory", description: "Explore rejection and importance sampling.", mode: "explore"},
  {chapterId: "chapter-12", title: "PCA laboratory", description: "Reduce selected Melbourne features.", mode: "explore"},
  {chapterId: "chapter-13", title: "Sequential-state laboratory", description: "Explore hidden-state transitions.", mode: "explore"},
  {chapterId: "chapter-14", title: "Ensemble laboratory", description: "Compare combined model predictions.", mode: "explore"}
] AS row
WITH row, row.chapterId + "-lesson-" + toLower(replace(replace(row.title, " ", "-"), "/", "-")) AS lessonId
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (lesson:Lesson {id: lessonId})
SET lesson.title = row.title,
    lesson.description = row.description,
    lesson.mode = row.mode,
    lesson.route = row.route
MERGE (chapter)-[:HAS_LESSON]->(lesson);

MATCH (lesson:Lesson)
WHERE lesson.route IS NOT NULL
MERGE (page:AppPage {route: lesson.route})
ON CREATE SET page.name = lesson.title
MERGE (lesson)-[:OPENS]->(page);

UNWIND [
  {chapterId: "chapter-1", index: 1, title: "Distinguish regression and classification."},
  {chapterId: "chapter-1", index: 2, title: "Interpret training and test error."},
  {chapterId: "chapter-1", index: 3, title: "Connect polynomial curve fitting to model complexity."},
  {chapterId: "chapter-2", index: 1, title: "Interpret marginal and conditional distributions."},
  {chapterId: "chapter-2", index: 2, title: "Estimate Gaussian parameters by maximum likelihood."},
  {chapterId: "chapter-2", index: 3, title: "Use conjugate priors for Bayesian updates."},
  {chapterId: "chapter-3", index: 1, title: "Fit linear basis models"},
  {chapterId: "chapter-3", index: 2, title: "Control complexity with regularization"},
  {chapterId: "chapter-3", index: 3, title: "Quantify predictive uncertainty"},
  {chapterId: "chapter-4", index: 1, title: "Compare discriminative and generative classifiers"},
  {chapterId: "chapter-4", index: 2, title: "Interpret posterior class probabilities"},
  {chapterId: "chapter-4", index: 3, title: "Build multiclass models"},
  {chapterId: "chapter-5", index: 1, title: "Trace forward propagation"},
  {chapterId: "chapter-5", index: 2, title: "Apply backpropagation"},
  {chapterId: "chapter-5", index: 3, title: "Interpret Hessian information"},
  {chapterId: "chapter-6", index: 1, title: "Construct positive-definite kernel matrices"},
  {chapterId: "chapter-6", index: 2, title: "Interpret Gaussian-process predictions"},
  {chapterId: "chapter-7", index: 1, title: "Interpret separating margins"},
  {chapterId: "chapter-7", index: 2, title: "Identify support or relevance vectors"},
  {chapterId: "chapter-7", index: 3, title: "Compare sparse solutions"},
  {chapterId: "chapter-8", index: 1, title: "Represent a directed probabilistic model"},
  {chapterId: "chapter-8", index: 2, title: "Interpret conditional independence"},
  {chapterId: "chapter-8", index: 3, title: "Perform basic inference"},
  {chapterId: "chapter-9", index: 1, title: "Separate the E-step and M-step"},
  {chapterId: "chapter-9", index: 2, title: "Interpret mixture responsibilities"},
  {chapterId: "chapter-9", index: 3, title: "Select complexity"},
  {chapterId: "chapter-10", index: 1, title: "Construct a variational lower bound"},
  {chapterId: "chapter-10", index: 2, title: "Interpret mean-field factorization"},
  {chapterId: "chapter-11", index: 1, title: "Estimate expectations with samples"},
  {chapterId: "chapter-11", index: 2, title: "Interpret rejection and importance methods"},
  {chapterId: "chapter-11", index: 3, title: "Diagnose Markov-chain sampling"},
  {chapterId: "chapter-12", index: 1, title: "Project data onto principal components"},
  {chapterId: "chapter-12", index: 2, title: "Interpret explained variance"},
  {chapterId: "chapter-12", index: 3, title: "Reconstruct from latent coordinates"},
  {chapterId: "chapter-13", index: 1, title: "Interpret transition matrices"},
  {chapterId: "chapter-13", index: 2, title: "Apply forward and Viterbi inference"},
  {chapterId: "chapter-13", index: 3, title: "Estimate latent state sequences"},
  {chapterId: "chapter-14", index: 1, title: "Compare individual and combined predictions"},
  {chapterId: "chapter-14", index: 2, title: "Interpret model weighting"},
  {chapterId: "chapter-14", index: 3, title: "Analyze ensemble uncertainty"}
] AS row
WITH row, row.chapterId + "-objective-" + toString(row.index) AS objectiveId
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (objective:LearningObjective {id: objectiveId})
SET objective.title = row.title
MERGE (chapter)-[:HAS_OBJECTIVE]->(objective);

UNWIND [
  {chapterId: "chapter-1", name: "Basic probability"},
  {chapterId: "chapter-1", name: "Functions and vectors"},
  {chapterId: "chapter-1", name: "Least squares"},
  {chapterId: "chapter-2", name: "Elementary probability"},
  {chapterId: "chapter-2", name: "Expectation and variance"},
  {chapterId: "chapter-2", name: "Bayes' theorem"},
  {chapterId: "chapter-3", name: "Linear algebra"},
  {chapterId: "chapter-4", name: "Linear algebra"},
  {chapterId: "chapter-4", name: "Probability"},
  {chapterId: "chapter-5", name: "Differentiation"},
  {chapterId: "chapter-5", name: "Matrix calculus"},
  {chapterId: "chapter-6", name: "Gaussian distributions"},
  {chapterId: "chapter-7", name: "Quadratic optimization"},
  {chapterId: "chapter-9", name: "Maximum likelihood"},
  {chapterId: "chapter-10", name: "Kullback-Leibler divergence"},
  {chapterId: "chapter-11", name: "Monte Carlo intuition"},
  {chapterId: "chapter-12", name: "Eigenvalues"},
  {chapterId: "chapter-12", name: "Covariance matrices"},
  {chapterId: "chapter-13", name: "Dynamic programming"},
  {chapterId: "chapter-14", name: "Earlier regression and classification chapters"}
] AS row
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (concept:Concept {name: row.name})
MERGE (chapter)-[:REQUIRES_CONCEPT]->(concept);

UNWIND [
  {chapterId: "chapter-3", prerequisiteId: "chapter-1"},
  {chapterId: "chapter-3", prerequisiteId: "chapter-2"},
  {chapterId: "chapter-4", prerequisiteId: "chapter-3"},
  {chapterId: "chapter-5", prerequisiteId: "chapter-3"},
  {chapterId: "chapter-6", prerequisiteId: "chapter-3"},
  {chapterId: "chapter-7", prerequisiteId: "chapter-6"},
  {chapterId: "chapter-9", prerequisiteId: "chapter-2"},
  {chapterId: "chapter-10", prerequisiteId: "chapter-8"},
  {chapterId: "chapter-10", prerequisiteId: "chapter-9"},
  {chapterId: "chapter-12", prerequisiteId: "chapter-2"},
  {chapterId: "chapter-12", prerequisiteId: "chapter-9"},
  {chapterId: "chapter-13", prerequisiteId: "chapter-8"},
  {chapterId: "chapter-14", prerequisiteId: "chapter-3"},
  {chapterId: "chapter-14", prerequisiteId: "chapter-4"}
] AS row
MATCH (chapter:Chapter {id: row.chapterId})
MATCH (prerequisite:Chapter {id: row.prerequisiteId})
MERGE (chapter)-[:PREREQUISITE]->(prerequisite);

UNWIND [
  {goalId: "train-neural-network", chapterId: "chapter-5"},
  {goalId: "explore-graphical-model", chapterId: "chapter-8"},
  {goalId: "train-linear-regression", chapterId: "chapter-3"},
  {goalId: "train-linear-classifier", chapterId: "chapter-4"}
] AS row
MATCH (goal:Goal {id: row.goalId})
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (goal)-[:SUPPORTED_BY]->(chapter);
