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
CREATE CONSTRAINT topic_id IF NOT EXISTS
FOR (node:Topic) REQUIRE node.id IS UNIQUE;

MATCH (goal:Goal {id: "explore-prml-graph-labs"})-[:HAS_STEP]->(step:GuideStep)
DETACH DELETE step;
MATCH (goal:Goal {id: "explore-prml-graph-labs"})
DETACH DELETE goal;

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
  },
  {
    id: "visualize-numeric-categorical-data",
    title: "Visualise numeric and categorical data",
    description: "Create univariate distributions and multivariate comparisons on the Data Visualisation page."
  },
  {
    id: "fit-polynomial-model",
    title: "Fit a polynomial model",
    description: "Fit and interpret a univariate curve or a multivariate polynomial slice on the Polynomial Curve Fitting page."
  },
  {
    id: "compare-gaussian-mle",
    title: "Compare Gaussian parameters with maximum likelihood",
    description: "Compare chosen Gaussian parameters with the maximum-likelihood fit and inspect a bivariate Gaussian summary."
  },
  {
    id: "explore-probability-distributions",
    title: "Explore probability distributions",
    description: "Plot marginal, conditional, and parameterized distributions using the controls on the Probability Distribution Explorer page."
  },
  {
    id: "compare-multinomial-probabilities",
    title: "Compare multinomial probabilities",
    description: "Compare category-wise maximum-likelihood estimates with Dirichlet posterior means on the Multinomial Distribution page."
  },
  {
    id: "inspect-bernoulli-bayes",
    title: "Inspect a Bayesian Bernoulli update",
    description: "Explore the discrete feature plot and see how Beta prior parameters change the Bernoulli posterior on the Bayesian Bernoulli page."
  },
  {
    id: "visualize-svm-margin",
    title: "Visualise SVM decision margins",
    description: "Train a binary linear support-vector classifier and inspect its separating line, margin lines, and support vectors in Kernel Methods Studio."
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
  },
  {
    id: "visualize-numeric-categorical-data:1",
    goalId: "visualize-numeric-categorical-data",
    order: 1,
    title: "Plot one variable",
    page: "Data Visualisation",
    route: "/scatter-graph",
    instructions: "Set Visualization format to Univariate distribution, choose a numeric or discrete Variable, then select Plot distribution. Read the resulting density line for numeric data or probability bars for categorical data.",
    control: "Visualization format / Variable / Plot distribution"
  },
  {
    id: "visualize-numeric-categorical-data:2",
    goalId: "visualize-numeric-categorical-data",
    order: 2,
    title: "Compare numeric features",
    page: "Data Visualisation",
    route: "/scatter-graph",
    instructions: "Set Visualization format to Multivariate analysis and Multivariate view to Numeric relationships. Choose different X-axis and Y-axis numeric features; optionally choose Stratify by category to color groups, then compare the scatter plot and its axis labels.",
    control: "Visualization format / Multivariate view / X-axis numeric feature / Y-axis numeric feature / Stratify by category"
  },
  {
    id: "visualize-numeric-categorical-data:3",
    goalId: "visualize-numeric-categorical-data",
    order: 3,
    title: "Compare a numeric measure by category",
    page: "Data Visualisation",
    route: "/scatter-graph",
    instructions: "Choose Numeric outcome by category under Multivariate view, then select a Categorical feature and Numeric measure. Compare the plotted observations across categories; infrequent categories may be grouped as Other.",
    control: "Multivariate view / Categorical feature / Numeric measure"
  },
  {
    id: "visualize-numeric-categorical-data:4",
    goalId: "visualize-numeric-categorical-data",
    order: 4,
    title: "Cross-tabulate two categories",
    page: "Data Visualisation",
    route: "/scatter-graph",
    instructions: "Choose Categorical cross-tabulation under Multivariate view. Select different values for Rows / first category and Columns / second category, then read the stacked bars as counts of co-occurring category pairs.",
    control: "Multivariate view / Rows / first category / Columns / second category"
  },
  {
    id: "fit-polynomial-model:1",
    goalId: "fit-polynomial-model",
    order: 1,
    title: "Fit a univariate curve",
    page: "Polynomial Curve Fitting",
    route: "/polynomial-fit",
    instructions: "Leave the input switch at One input feature, choose the X-axis Feature and Polynomial Degree, then select Fit Polynomial. Inspect the fitted curve and the reported fit results.",
    control: "One input feature / X-axis Feature / Polynomial Degree / Fit Polynomial"
  },
  {
    id: "fit-polynomial-model:2",
    goalId: "fit-polynomial-model",
    order: 2,
    title: "Fit a multivariate curve slice",
    page: "Polynomial Curve Fitting",
    route: "/polynomial-fit",
    instructions: "Turn on the input switch, choose the X-axis Feature, and select one to four Additional input features. Enter a value in each held-constant field, choose a degree from 1 to 5, and select Fit Polynomial. The plotted curve varies the X-axis feature while holding the others at your values.",
    control: "Input switch / X-axis Feature / Additional input features / Held constant / Polynomial Degree / Fit Polynomial"
  },
  {
    id: "compare-gaussian-mle:1",
    goalId: "compare-gaussian-mle",
    order: 1,
    title: "Compare a Gaussian with its MLE",
    page: "Maximum Likelihood",
    route: "/maximum-likelihood",
    instructions: "Choose a numeric Feature. Move the mean μ and variance σ² sliders and compare your orange Gaussian curve with the dashed MLE curve and the empirical density; use the average log-likelihood values to see how closely your parameters match the MLE.",
    control: "Feature / Mean μ / Variance σ²"
  },
  {
    id: "compare-gaussian-mle:2",
    goalId: "compare-gaussian-mle",
    order: 2,
    title: "Inspect a bivariate Gaussian summary",
    page: "Maximum Likelihood",
    route: "/maximum-likelihood",
    instructions: "Choose a different Second feature. Inspect the paired observations and 95% Gaussian contour, then read the displayed means, variances, covariance, and correlation for the selected feature pair.",
    control: "Second feature / Bivariate Gaussian chart / Covariance summary"
  },
  {
    id: "explore-probability-distributions:1",
    goalId: "explore-probability-distributions",
    order: 1,
    title: "Plot a marginal distribution",
    page: "Probability Distribution Explorer",
    route: "/guassian",
    instructions: "Optionally adjust KDE bandwidth and Graph points, choose a Feature under Marginal distribution, then select Plot marginal distribution. Read the plotted density or discrete probability mass and its observations-used count.",
    control: "KDE bandwidth / Graph points / Feature / Plot marginal distribution"
  },
  {
    id: "explore-probability-distributions:2",
    goalId: "explore-probability-distributions",
    order: 2,
    title: "Plot a conditional distribution",
    page: "Probability Distribution Explorer",
    route: "/guassian",
    instructions: "Choose a Target feature and one or more Conditioning features. Enter a value for every selected condition, using a number for numeric features or a category for categorical features, then select Plot conditional distribution and inspect the conditioned result.",
    control: "Target feature / Conditioning features / Condition values / Plot conditional distribution"
  },
  {
    id: "explore-probability-distributions:3",
    goalId: "explore-probability-distributions",
    order: 3,
    title: "Explore a parameterized family",
    page: "Probability Distribution Explorer",
    route: "/guassian",
    instructions: "Choose a Distribution family, enter its displayed parameters, and select Plot distribution. Compare the resulting probability mass or density; for Dirichlet, interpret the curves as component marginals.",
    control: "Distribution family / Parameters / Plot distribution"
  },
  {
    id: "compare-multinomial-probabilities:1",
    goalId: "compare-multinomial-probabilities",
    order: 1,
    title: "Adjust the Dirichlet prior",
    page: "Multinomial Distribution",
    route: "/multinomial",
    instructions: "In a feature panel, enter a positive value for Symmetric Dirichlet prior α. The chart updates as you type; compare the MLE and Dirichlet posterior mean lines across categories to see how the prior smooths category probabilities.",
    control: "Symmetric Dirichlet prior α / MLE line / Dirichlet posterior mean line"
  },
  {
    id: "compare-multinomial-probabilities:2",
    goalId: "compare-multinomial-probabilities",
    order: 2,
    title: "Interpret the probability summary",
    page: "Multinomial Distribution",
    route: "/multinomial",
    instructions: "Read N and K above the chart to identify the observation and category counts. Compare the displayed log-likelihood, multinomial coefficient, and Dirichlet density values while varying α.",
    control: "N / K / Log-likelihood / Log multinomial coefficient / Dirichlet PDF at MLE"
  },
  {
    id: "inspect-bernoulli-bayes:1",
    goalId: "inspect-bernoulli-bayes",
    order: 1,
    title: "View a discrete feature distribution",
    page: "Bayesian Bernoulli",
    route: "/binomial-graph",
    instructions: "In the Discrete Distribution panel, choose Rooms, Bathroom, Car, or Bedroom2 from Select Feature. The line chart updates to show the probability of each observed value.",
    control: "Select Feature"
  },
  {
    id: "inspect-bernoulli-bayes:2",
    goalId: "inspect-bernoulli-bayes",
    order: 2,
    title: "Update the Bernoulli probability",
    page: "Bayesian Bernoulli",
    route: "/binomial-graph",
    instructions: "In the Bayesian Bernoulli panel, set positive Prior α and Prior β values, choose a Price feature, and set Grid points. The chart updates automatically; compare the prior, likelihood, and posterior curves and read the threshold, sample count, successes, and MLE summary.",
    control: "Prior α / Prior β / Price feature / Grid points / Prior / Likelihood / Posterior"
  },
  {
    id: "visualize-svm-margin:1",
    goalId: "visualize-svm-margin",
    order: 1,
    title: "Choose a binary classification view",
    page: "Kernel Methods Studio",
    route: "/kernel-methods",
    instructions: "Set Task to Classification, choose exactly two Input vectors, and select a numeric Target with Quantile bins set to 2. This gives the margin plot a two-dimensional feature plane and two classes.",
    control: "Task / Input vectors / Target / Quantile bins for numeric targets"
  },
  {
    id: "visualize-svm-margin:2",
    goalId: "visualize-svm-margin",
    order: 2,
    title: "Train a linear support-vector classifier",
    page: "Kernel Methods Studio",
    route: "/kernel-methods",
    instructions: "Choose Support Vector Classification (SVC), set Kernel to Linear, adjust C / regularization if needed, then select Train kernel method.",
    control: "Method / Kernel / C / regularization / Train kernel method"
  },
  {
    id: "visualize-svm-margin:3",
    goalId: "visualize-svm-margin",
    order: 3,
    title: "Read the boundary, margins, and support vectors",
    page: "Kernel Methods Studio",
    route: "/kernel-methods",
    instructions: "In the result plot, compare the two class colors, the solid decision boundary, and the dashed -1/+1 margin lines. Red diamonds mark the support vectors that determine the boundary; compare their count with the classification accuracy.",
    control: "Decision boundary / Margin lines / Support vectors / Accuracy"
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
    chapter.description = coalesce(chapter.description, row.summary),
    chapter.phase = row.phase,
    chapter.objectives = row.objectives,
    chapter.prerequisites = row.prerequisites,
    chapter.keyEquations = row.equations;

UNWIND [
  {chapterId: "chapter-1", title: "Data visualisation", description: "Explore univariate distributions, numeric associations, numeric-by-category comparisons, and categorical cross-tabs.", mode: "explore", route: "/scatter-graph"},
  {chapterId: "chapter-1", title: "Polynomial curve fitting", description: "Fit increasingly complex polynomial models.", mode: "explore", route: "/polynomial-fit"},
  {chapterId: "chapter-1", title: "Maximum likelihood", description: "Connect squared error to Gaussian-noise likelihood.", mode: "derive", route: "/maximum-likelihood"},
  {chapterId: "chapter-1", title: "Overfitting", description: "Compare training and test behavior as degree increases.", mode: "practice"},
  {chapterId: "chapter-2", title: "Gaussian explorer", description: "Explore mean and variance on Melbourne features.", mode: "explore", route: "/guassian"},
  {chapterId: "chapter-2", title: "Bernoulli and beta", description: "Update binary-price beliefs from observed data.", mode: "explore", route: "/binomial-graph"},
  {chapterId: "chapter-2", title: "Multinomial distribution", description: "Estimate categorical property frequencies.", mode: "explore", route: "/multinomial"},
  {chapterId: "chapter-3", title: "Polynomial and basis fitting", description: "Examine basis-function regression.", mode: "explore", route: "/polynomial-fit"},
  {chapterId: "chapter-4", title: "Classification roadmap", description: "Relate discrimination and posterior probabilities.", mode: "learn"},
  {chapterId: "chapter-5", title: "Melbourne neural-network laboratory", description: "Train and inspect a Bishop-style network.", mode: "explore", route: "/neural-network"},
  {chapterId: "chapter-6", title: "Kernel laboratory", description: "Train kernel models and compare kernel geometry.", mode: "explore", route: "/kernel-methods"},
  {chapterId: "chapter-7", title: "Margin laboratory", description: "Train a support-vector classifier and inspect its margin geometry.", mode: "explore", route: "/kernel-methods"},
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
  {goalId: "train-linear-classifier", chapterId: "chapter-4"},
  {goalId: "visualize-numeric-categorical-data", chapterId: "chapter-1"},
  {goalId: "fit-polynomial-model", chapterId: "chapter-1"},
  {goalId: "compare-gaussian-mle", chapterId: "chapter-1"},
  {goalId: "explore-probability-distributions", chapterId: "chapter-2"},
  {goalId: "compare-multinomial-probabilities", chapterId: "chapter-2"},
  {goalId: "inspect-bernoulli-bayes", chapterId: "chapter-2"},
  {goalId: "visualize-svm-margin", chapterId: "chapter-6"},
  {goalId: "visualize-svm-margin", chapterId: "chapter-7"}
] AS row
MATCH (goal:Goal {id: row.goalId})
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (goal)-[:SUPPORTED_BY]->(chapter);

UNWIND [
  {chapterId: "chapter-1", id: "concept-ch1-pattern-recognition", name: "Pattern Recognition", definition: "Discovering structure and making predictions or decisions from observed data.", intuition: "Infer useful structure from examples instead of encoding every possible case explicitly."},
  {chapterId: "chapter-1", id: "concept-ch1-model-complexity", name: "Model Complexity", definition: "The capacity of a model to represent increasingly varied patterns.", intuition: "Greater flexibility can improve fit but can also increase overfitting risk."},
  {chapterId: "chapter-1", id: "concept-ch1-generalization", name: "Generalization", definition: "A model's ability to perform well on unseen data.", intuition: "Training performance alone does not establish that a model has learned the underlying pattern."},
  {chapterId: "chapter-2", id: "concept-ch2-probability-distribution", name: "Probability Distribution", definition: "A function or measure describing how probability is assigned to random variables or outcomes.", intuition: "A distribution represents both typical values and their relative plausibility."},
  {chapterId: "chapter-2", id: "concept-ch2-gaussian", name: "Gaussian Distribution", definition: "A continuous distribution characterized by a mean and covariance or variance.", intuition: "The Gaussian is symmetric, analytically convenient, and naturally arises under many additive-noise assumptions."},
  {chapterId: "chapter-2", id: "concept-ch2-bayesian-update", name: "Bayesian Update", definition: "Combining a prior distribution with observed evidence through a likelihood.", intuition: "Learning is a revision of beliefs as evidence becomes available."},
  {chapterId: "chapter-3", id: "concept-ch3-basis-functions", name: "Basis Functions", definition: "Feature transformations that allow linear parameter combinations to represent nonlinear functions.", intuition: "Transform raw inputs into useful components before applying a linear model."},
  {chapterId: "chapter-3", id: "concept-ch3-linear-regression", name: "Linear Regression", definition: "Prediction using a linear combination of basis functions.", intuition: "Fit a smooth function while keeping the parameters and basis expansion explicit."},
  {chapterId: "chapter-3", id: "concept-ch3-bayesian-linear-regression", name: "Bayesian Linear Regression", definition: "Linear regression with distributions over weights and predictive uncertainty.", intuition: "Represent not one fitted line but a distribution over plausible lines."},
  {chapterId: "chapter-4", id: "concept-ch4-discriminant", name: "Discriminant Function", definition: "A function that assigns an input to a class or ranks competing class decisions.", intuition: "Divide the input space into class regions using learned scores."},
  {chapterId: "chapter-4", id: "concept-ch4-generative-model", name: "Generative Classification Model", definition: "A classifier that models class priors and class-conditional distributions.", intuition: "Model how features arise for each class, then apply Bayes' theorem."},
  {chapterId: "chapter-4", id: "concept-ch4-logistic-regression", name: "Logistic Regression", definition: "Discriminative probabilistic classification using sigmoid or softmax outputs.", intuition: "Convert linear class scores into calibrated class probabilities."},
  {chapterId: "chapter-5", id: "concept-ch5-feed-forward-network", name: "Feed-Forward Neural Network", definition: "A parameterized layered function that transforms inputs through hidden units to outputs.", intuition: "Successive nonlinear transformations can represent increasingly complex mappings."},
  {chapterId: "chapter-5", id: "concept-ch5-backpropagation", name: "Backpropagation", definition: "Efficient computation of error derivatives by applying the chain rule backward through a network.", intuition: "Trace output error through the network to determine each parameter's contribution."},
  {chapterId: "chapter-5", id: "concept-ch5-mixture-density-network", name: "Mixture Density Network", definition: "A neural network that outputs parameters of a conditional mixture distribution.", intuition: "Represent multimodal conditional outcomes rather than forcing a single mean."},
  {chapterId: "chapter-6", id: "concept-ch6-kernel", name: "Kernel Function", definition: "A function computing similarity or an inner product in an implicit feature space.", intuition: "Compare observations without explicitly constructing every feature dimension."},
  {chapterId: "chapter-6", id: "concept-ch6-dual-representation", name: "Dual Representation", definition: "A model expressed in terms of training-data inner products or kernel evaluations.", intuition: "Move from explicit weights to dependence on training observations."},
  {chapterId: "chapter-6", id: "concept-ch6-gaussian-process", name: "Gaussian Process", definition: "A distribution over functions characterized by a mean function and covariance kernel.", intuition: "Specify relationships between function values before observing the function."},
  {chapterId: "chapter-7", id: "concept-ch7-max-margin", name: "Maximum-Margin Classification", definition: "Choose a decision boundary maximizing the smallest geometric distance to the observations.", intuition: "Leave the greatest possible clearance around the separating boundary."},
  {chapterId: "chapter-7", id: "concept-ch7-support-vector-machine", name: "Support Vector Machine", definition: "A kernel maximum-margin classifier represented by sparse support vectors.", intuition: "A small set of boundary observations determines the final classifier."},
  {chapterId: "chapter-7", id: "concept-ch7-relevance-vector-machine", name: "Relevance Vector Machine", definition: "A sparse Bayesian kernel model providing probabilistic predictions.", intuition: "Sparsity-inducing priors retain only relevant training basis functions."},
  {chapterId: "chapter-8", id: "concept-ch8-bayesian-network", name: "Bayesian Network", definition: "A directed acyclic graph encoding conditional dependencies and joint-factorization structure.", intuition: "Local parent-to-child conditional distributions assemble a global joint distribution."},
  {chapterId: "chapter-8", id: "concept-ch8-markov-random-field", name: "Markov Random Field", definition: "An undirected graphical model factorized into clique potentials.", intuition: "Nearby variables interact locally without assigned causal directions."},
  {chapterId: "chapter-8", id: "concept-ch8-message-passing", name: "Graphical-Model Message Passing", definition: "Inference by exchanging local factor summaries across a graph.", intuition: "Combine local evidence instead of enumerating every global configuration."},
  {chapterId: "chapter-9", id: "concept-ch9-mixture-model", name: "Mixture Model", definition: "A distribution formed by combining several component distributions.", intuition: "Represent heterogeneous data as multiple overlapping populations."},
  {chapterId: "chapter-9", id: "concept-ch9-em", name: "Expectation Maximization", definition: "An iterative method for maximum likelihood with latent variables.", intuition: "Alternate between estimating hidden responsibilities and updating component parameters."},
  {chapterId: "chapter-9", id: "concept-ch9-responsibility", name: "Responsibility", definition: "The posterior probability that a component generated an observation.", intuition: "Softly assign observations to components according to model evidence."},
  {chapterId: "chapter-10", id: "concept-ch10-variational-inference", name: "Variational Inference", definition: "Approximate posterior inference by optimizing a simpler distribution.", intuition: "Turn posterior computation into an optimization problem."},
  {chapterId: "chapter-10", id: "concept-ch10-elbo", name: "Evidence Lower Bound", definition: "A lower bound on log evidence used to optimize variational approximations.", intuition: "Improve the approximation while explicitly accounting for divergence from the posterior."},
  {chapterId: "chapter-10", id: "concept-ch10-expectation-propagation", name: "Expectation Propagation", definition: "Approximate inference that iteratively matches local posterior moments.", intuition: "Update each approximate factor to preserve aggregate moments."},
  {chapterId: "chapter-11", id: "concept-ch11-monte-carlo", name: "Monte Carlo Estimation", definition: "Estimate expectations or integrals using random samples.", intuition: "Approximate difficult averages from representative simulated values."},
  {chapterId: "chapter-11", id: "concept-ch11-mcmc", name: "Markov Chain Monte Carlo", definition: "Generate dependent samples from a target distribution using a Markov transition process.", intuition: "Build a random walk whose long-run distribution is the target."},
  {chapterId: "chapter-11", id: "concept-ch11-importance-sampling", name: "Importance Sampling", definition: "Estimate target expectations using samples drawn from a proposal distribution.", intuition: "Correct proposal bias with importance weights."},
  {chapterId: "chapter-12", id: "concept-ch12-pca", name: "Principal Component Analysis", definition: "Linear dimensionality reduction based on directions of maximum variance.", intuition: "Project data onto orthogonal directions that preserve the most variance."},
  {chapterId: "chapter-12", id: "concept-ch12-probabilistic-pca", name: "Probabilistic PCA", definition: "A latent-variable Gaussian model associated with principal-component projection.", intuition: "Represent observed data as latent coordinates plus Gaussian noise."},
  {chapterId: "chapter-12", id: "concept-ch12-factor-analysis", name: "Factor Analysis", definition: "A latent-variable model describing observed covariance through shared factors and independent noise.", intuition: "Separate shared latent structure from variable-specific noise."},
  {chapterId: "chapter-13", id: "concept-ch13-state-space-model", name: "State-Space Model", definition: "A model for observations generated from evolving latent states.", intuition: "Track hidden system state over time using transitions and observations."},
  {chapterId: "chapter-13", id: "concept-ch13-hidden-markov-model", name: "Hidden Markov Model", definition: "A sequential model with discrete latent states and Markov transitions.", intuition: "Hidden states evolve according to transition probabilities and emit observations."},
  {chapterId: "chapter-13", id: "concept-ch13-viterbi", name: "Viterbi Inference", definition: "Dynamic programming for the most probable latent-state sequence.", intuition: "Retain the best predecessor path for each state and time."},
  {chapterId: "chapter-14", id: "concept-ch14-bayesian-model-averaging", name: "Bayesian Model Averaging", definition: "Combine predictions using posterior model probabilities.", intuition: "Model uncertainty is propagated through weighted alternative explanations."},
  {chapterId: "chapter-14", id: "concept-ch14-committee", name: "Committee Model", definition: "Combine several models to improve predictive performance.", intuition: "Independent errors may cancel when predictions are aggregated."},
  {chapterId: "chapter-14", id: "concept-ch14-boosting", name: "Boosting", definition: "Sequentially train models to correct weaknesses of earlier ensemble members.", intuition: "Add focused learners rather than training identical models independently."}
] AS row
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (concept:Concept {name: row.name})
SET concept.id = row.id,
    concept.definition = row.definition,
    concept.intuition = row.intuition
MERGE (chapter)-[:COVERS]->(concept);

UNWIND [
  {id: "math-ch1-polynomial-basis", name: "Polynomial Basis", symbol: "φ_j(x)", definition: "A feature basis formed from powers of an input.", formula: "φ_j(x) = x^j"},
  {id: "math-ch1-least-squares", name: "Least Squares", symbol: "E(w)", definition: "An objective measuring squared prediction error.", formula: "E(w) = 1/2 Σ_n (y(x_n,w)-t_n)^2"},
  {id: "math-ch2-gaussian", name: "Gaussian Density", symbol: "N(x|μ,σ²)", definition: "A continuous density parameterized by mean and variance.", formula: "N(x|μ,σ²) = exp(-(x-μ)²/(2σ²))/√(2πσ²)"},
  {id: "math-ch3-design-matrix", name: "Design Matrix", symbol: "Φ", definition: "Matrix of basis-function values for training observations.", formula: "Φ_nm = φ_m(x_n)"},
  {id: "math-ch4-sigmoid", name: "Logistic Sigmoid", symbol: "σ(a)", definition: "Maps a real score to a probability in the open interval (0,1).", formula: "σ(a) = 1/(1+exp(-a))"},
  {id: "math-ch5-network-gradient", name: "Network Gradient", symbol: "∇E", definition: "Vector of error derivatives with respect to network parameters.", formula: "∇E = [∂E/∂w_1,...,∂E/∂w_M]^T"},
  {id: "math-ch6-kernel", name: "Kernel Function", symbol: "k(x,x')", definition: "An inner product or similarity in an implicit feature space.", formula: "k(x,x') = φ(x)^Tφ(x')"},
  {id: "math-ch7-margin", name: "Geometric Margin", symbol: "γ_n", definition: "Perpendicular margin of an observation from a decision boundary.", formula: "γ_n = t_n y(x_n)/||w||"},
  {id: "math-ch8-joint-factorization", name: "Graphical Joint Factorization", symbol: "p(x)", definition: "Factorization induced by a graphical model.", formula: "p(x) = ∏_k p(x_k|pa_k)"},
  {id: "math-ch9-mixture", name: "Finite Mixture", symbol: "p(x)", definition: "A convex combination of component densities.", formula: "p(x)=Σ_k π_k p(x|k)"},
  {id: "math-ch10-elbo", name: "Evidence Lower Bound", symbol: "L(q)", definition: "A lower bound used to optimize variational approximations.", formula: "L(q)=E_q[ln p(x,z)]-E_q[ln q(z)]"},
  {id: "math-ch11-monte-carlo", name: "Monte Carlo Expectation", symbol: "E[f]", definition: "An expectation estimated by representative samples.", formula: "E[f]≈1/L Σ_l f(z_l)"},
  {id: "math-ch12-covariance", name: "Covariance Matrix", symbol: "S", definition: "Matrix of variances and covariances among observed variables.", formula: "S=(1/N)Σ_n(x_n-x̄)(x_n-x̄)^T"},
  {id: "math-ch13-forward-recursion", name: "Sequential Forward Recursion", symbol: "α_t(j)", definition: "Forward probability of state j and observations through time t.", formula: "α_t(j)=p(x_1:t,s_t=j)"},
  {id: "math-ch14-model-average", name: "Model Averaging", symbol: "p(y|x)", definition: "Prediction weighted across candidate models.", formula: "p(y|x)=Σ_m p(y|x,m)p(m|x)"}
] AS row
MERGE (tool:MathTool {id: row.id})
SET tool.name = row.name,
    tool.symbol = row.symbol,
    tool.definition = row.definition,
    tool.formula = row.formula;

UNWIND [
  {id: "algorithm-ch1-polynomial-fit", name: "Polynomial Curve Fitting", goal: "Fit a polynomial function to observations.", chapterId: "chapter-1"},
  {id: "algorithm-ch2-mle", name: "Gaussian Maximum Likelihood", goal: "Estimate Gaussian parameters from observations.", chapterId: "chapter-2"},
  {id: "algorithm-ch3-bayesian-linear", name: "Bayesian Linear Regression", goal: "Infer weight distributions and predictive uncertainty.", chapterId: "chapter-3"},
  {id: "algorithm-ch4-logistic", name: "Logistic/Softmax Training", goal: "Fit discriminative probabilistic classifiers.", chapterId: "chapter-4"},
  {id: "algorithm-ch5-backpropagation", name: "Backpropagation", goal: "Compute neural-network error derivatives.", chapterId: "chapter-5"},
  {id: "algorithm-ch6-gp-regression", name: "Gaussian Process Regression", goal: "Compute predictive Gaussian distributions.", chapterId: "chapter-6"},
  {id: "algorithm-ch7-svm", name: "Support Vector Training", goal: "Learn a sparse maximum-margin kernel classifier.", chapterId: "chapter-7"},
  {id: "algorithm-ch8-sum-product", name: "Sum-Product Inference", goal: "Compute marginals by graphical-model message passing.", chapterId: "chapter-8"},
  {id: "algorithm-ch9-em", name: "Expectation Maximization", goal: "Optimize latent-variable mixture models.", chapterId: "chapter-9"},
  {id: "algorithm-ch10-variational", name: "Variational Optimization", goal: "Optimize a tractable posterior approximation.", chapterId: "chapter-10"},
  {id: "algorithm-ch11-mcmc", name: "Markov Chain Monte Carlo", goal: "Generate samples from a target distribution.", chapterId: "chapter-11"},
  {id: "algorithm-ch12-pca", name: "Principal Component Analysis", goal: "Find directions retaining maximum variance.", chapterId: "chapter-12"},
  {id: "algorithm-ch13-forward-viterbi", name: "Forward and Viterbi Inference", goal: "Infer sequence likelihood or the most probable latent path.", chapterId: "chapter-13"},
  {id: "algorithm-ch14-combination", name: "Model Combination", goal: "Aggregate predictions across multiple candidate models.", chapterId: "chapter-14"}
] AS row
MERGE (algorithm:Algorithm {id: row.id})
SET algorithm.name = row.name,
    algorithm.goal = row.goal
WITH algorithm, row
MATCH (chapter:Chapter {id: row.chapterId})
MERGE (chapter)-[:USES_ALGORITHM]->(algorithm);

UNWIND [
  {id: "analogy-ch1-generalization", name: "The Exam", target: "Generalization", description: "Training performance resembles practice; unseen-test performance measures whether learning transfers."},
  {id: "analogy-ch2-belief-update", name: "The Weather Forecast", target: "Bayesian Update", description: "New observations revise a forecast while preserving prior expectations."},
  {id: "analogy-ch3-cloud", name: "The Line Cloud", target: "Bayesian Linear Regression", description: "A distribution over plausible lines expresses uncertainty rather than committing to one fitted line."},
  {id: "analogy-ch4-pressure-gauge", name: "The Pressure Gauge", target: "Logistic Regression", description: "A sigmoid turns a linear class score into a probability-like pressure between classes."},
  {id: "analogy-ch5-assembly-line", name: "The Assembly Line", target: "Feed-Forward Networks", description: "Each layer transforms and passes representations to the next stage."},
  {id: "analogy-ch6-similarity-map", name: "The Similarity Map", target: "Kernel Functions", description: "A kernel records how closely observations relate in an implicit feature space."},
  {id: "analogy-ch7-widest-road", name: "The Widest Road", target: "Maximum-Margin Classification", description: "Place the boundary in the widest available gap between classes."},
  {id: "analogy-ch8-message-chain", name: "The Message Chain", target: "Graphical-Model Message Passing", description: "Variables and factors exchange compact summaries rather than every complete assignment."},
  {id: "analogy-ch9-populations", name: "The Mixed Population", target: "Mixture Model", description: "One dataset is modeled as several overlapping subpopulations."},
  {id: "analogy-ch10-simplified-map", name: "The Simplified Map", target: "Variational Inference", description: "A tractable map approximates a complex posterior landscape."},
  {id: "analogy-ch11-random-walk", name: "The Random Walk", target: "Markov Chain Monte Carlo", description: "A guided walk spends time in regions according to the target distribution."},
  {id: "analogy-ch12-shadow", name: "The Shadow", target: "Principal Component Analysis", description: "A projection retains the most informative silhouette of high-dimensional data."},
  {id: "analogy-ch13-tracks", name: "The Hidden Tracks", target: "State-Space Model", description: "Hidden positions evolve through time while observations reveal partial evidence."},
  {id: "analogy-ch14-council", name: "The Council", target: "Committee Model", description: "Several different predictions are aggregated into a more robust decision."}
] AS row
MERGE (analogy:Analogy {id: row.id})
SET analogy.name = row.name,
    analogy.target = row.target,
    analogy.description = row.description;

UNWIND [
  {chapterId: "chapter-1", toolId: "math-ch1-polynomial-basis"},
  {chapterId: "chapter-1", toolId: "math-ch1-least-squares"},
  {chapterId: "chapter-2", toolId: "math-ch2-gaussian"},
  {chapterId: "chapter-3", toolId: "math-ch3-design-matrix"},
  {chapterId: "chapter-4", toolId: "math-ch4-sigmoid"},
  {chapterId: "chapter-5", toolId: "math-ch5-network-gradient"},
  {chapterId: "chapter-6", toolId: "math-ch6-kernel"},
  {chapterId: "chapter-7", toolId: "math-ch7-margin"},
  {chapterId: "chapter-8", toolId: "math-ch8-joint-factorization"},
  {chapterId: "chapter-9", toolId: "math-ch9-mixture"},
  {chapterId: "chapter-10", toolId: "math-ch10-elbo"},
  {chapterId: "chapter-11", toolId: "math-ch11-monte-carlo"},
  {chapterId: "chapter-12", toolId: "math-ch12-covariance"},
  {chapterId: "chapter-13", toolId: "math-ch13-forward-recursion"},
  {chapterId: "chapter-14", toolId: "math-ch14-model-average"}
] AS row
MATCH (chapter:Chapter {id: row.chapterId})
MATCH (tool:MathTool {id: row.toolId})
MERGE (chapter)-[:USES_TOOL]->(tool);

UNWIND [
  {analogyId: "analogy-ch1-generalization", conceptName: "Generalization"},
  {analogyId: "analogy-ch2-belief-update", conceptName: "Bayesian Update"},
  {analogyId: "analogy-ch3-cloud", conceptName: "Bayesian Linear Regression"},
  {analogyId: "analogy-ch4-pressure-gauge", conceptName: "Logistic Regression"},
  {analogyId: "analogy-ch5-assembly-line", conceptName: "Feed-Forward Neural Network"},
  {analogyId: "analogy-ch6-similarity-map", conceptName: "Kernel Function"},
  {analogyId: "analogy-ch7-widest-road", conceptName: "Maximum-Margin Classification"},
  {analogyId: "analogy-ch8-message-chain", conceptName: "Graphical-Model Message Passing"},
  {analogyId: "analogy-ch9-populations", conceptName: "Mixture Model"},
  {analogyId: "analogy-ch10-simplified-map", conceptName: "Variational Inference"},
  {analogyId: "analogy-ch11-random-walk", conceptName: "Markov Chain Monte Carlo"},
  {analogyId: "analogy-ch12-shadow", conceptName: "Principal Component Analysis"},
  {analogyId: "analogy-ch13-tracks", conceptName: "State-Space Model"},
  {analogyId: "analogy-ch14-council", conceptName: "Committee Model"}
] AS row
MATCH (concept:Concept {name: row.conceptName})
MATCH (analogy:Analogy {id: row.analogyId})
MERGE (concept)-[:HAS_ANALOGY]->(analogy);

UNWIND [
  {chapterId:"chapter-1", topics:[
    {id:"ch1-polynomial-curve-fitting",title:"Polynomial Curve Fitting",theory:"A polynomial regressor is linear in its coefficients even though it is nonlinear in x. Increasing degree raises model flexibility and can reduce training error while increasing variance.",python_lab:"Fit degrees 0–12 with np.polyfit, plot predictions, and print train/test error.",experiment:"Compare train and test error as polynomial degree and dataset size change.",assessment:"Explain why low training error can coexist with poor generalization."},
    {id:"ch1-overfitting",title:"Overfitting and Regularization",theory:"Overfitting is sensitive parameter fitting to noise or incidental data structure. Regularization adds an inductive preference for simple or small-norm solutions.",python_lab:"Add ridge penalty λ Σw_j² to polynomial least squares and compare coefficients across λ.",experiment:"Sweep model degree and λ; plot validation error and coefficient magnitude.",assessment:"Choose a model using held-out evidence and justify the regularization strength."},
    {id:"ch1-likelihood",title:"Likelihood and Least Squares",theory:"For Gaussian target noise, minimizing squared error is equivalent to maximum-likelihood fitting of the mean.",python_lab:"Compute the Gaussian likelihood for candidate lines and compare its optimum with least squares.",experiment:"Add noise to synthetic targets and compare maximum-likelihood estimates.",assessment:"Derive the squared-error objective from Gaussian likelihood assumptions."}
  ]},
  {chapterId:"chapter-2", topics:[
    {id:"ch2-gaussian",title:"Gaussian Distributions",theory:"A Gaussian is parameterized by mean and variance or covariance. Its conditioning and marginalization properties make it central to PRML.",python_lab:"Fit univariate and multivariate Gaussian parameters and draw contours.",experiment:"Change mean, variance, and covariance and observe density/contour changes.",assessment:"Explain the roles of μ and Σ and derive marginal/conditional Gaussian behavior."},
    {id:"ch2-bayesian-distributions",title:"Bayesian Updates",theory:"A posterior combines likelihood evidence with a prior. Conjugate priors give closed-form posterior families.",python_lab:"Update Bernoulli/Beta or Gaussian parameters as observations arrive.",experiment:"Compare concentrated and diffuse priors across small and large data sets.",assessment:"Compute posterior parameters and explain prior influence as sample size grows."},
    {id:"ch2-discrete-distributions",title:"Discrete Distributions",theory:"Bernoulli/Binomial and categorical/Multinomial distributions model binary and counts data through different parameterizations.",python_lab:"Estimate counts and visualize Bernoulli, Binomial, and Multinomial probabilities.",experiment:"Compare empirical frequencies with theoretical distributions.",assessment:"Identify when a discrete model is appropriate and specify its parameters."}
  ]},
  {chapterId:"chapter-3", topics:[
    {id:"ch3-basis-models",title:"Linear Basis Models",theory:"Basis functions transform inputs, while model parameters remain linear. Polynomial, Gaussian, and sigmoidal bases express different nonlinear shapes.",python_lab:"Construct Φ for polynomial/Gaussian bases and solve least squares.",experiment:"Compare basis choices and basis counts on the same regression data.",assessment:"Explain why the model is nonlinear in x but linear in parameters."},
    {id:"ch3-regularization",title:"Regularization",theory:"A penalty biases weights toward a simpler region and controls effective complexity.",python_lab:"Implement ridge and evaluate coefficient norms for a λ grid.",experiment:"Plot validation error, weight norm, and predictions against λ.",assessment:"Explain bias-variance consequences of regularization."},
    {id:"ch3-bayesian-regression",title:"Bayesian Linear Regression",theory:"A Gaussian prior and likelihood induce a Gaussian posterior over weights and a Gaussian predictive distribution.",python_lab:"Compute posterior mean/covariance and predictive mean/variance.",experiment:"Observe uncertainty as input moves away from dense training regions.",assessment:"Derive posterior and predictive formulas and interpret predictive variance."}
  ]},
  {chapterId:"chapter-4", topics:[
    {id:"ch4-discriminants",title:"Linear Discriminants",theory:"Discriminant functions assign regions of input space to classes. Least-squares and Fisher projections offer different geometric criteria.",python_lab:"Fit least-squares/Fisher discriminants and plot decision boundaries.",experiment:"Compare boundaries under class imbalance and outliers.",assessment:"Contrast discriminant inference with posterior-probabilistic inference."},
    {id:"ch4-logistic",title:"Logistic and Softmax Models",theory:"Sigmoid or softmax links linear scores to binary or multiclass probabilities.",python_lab:"Fit logistic/softmax models with gradient descent or IRLS.",experiment:"Change decision threshold and class balance; inspect calibration.",assessment:"Explain log-loss and why argmax is not the only decision rule."},
    {id:"ch4-generative",title:"Probabilistic Generative Models",theory:"Generative classifiers model class priors and class-conditionals, then use Bayes' theorem.",python_lab:"Fit Gaussian class-conditionals and priors and compare posterior predictions.",experiment:"Compare shared and class-specific covariance assumptions.",assessment:"Derive posterior class probability and state assumptions."}
  ]},
  {chapterId:"chapter-5", topics:[
    {id:"ch5-forward-backprop",title:"Forward Propagation and Backpropagation",theory:"A network composes affine maps and activations. Backpropagation applies the chain rule in reverse to obtain parameter gradients.",python_lab:"Implement forward pass and manual backpropagation for a small network.",experiment:"Use gradient checks and compare analytical/numerical derivatives.",assessment:"Derive one hidden/output-unit gradient and explain the chain rule."},
    {id:"ch5-hessian-regularization",title:"Hessian and Regularization",theory:"The Hessian characterizes curvature; weight decay and early stopping control effective model complexity.",python_lab:"Compute Hessian-vector products and train with weight decay.",experiment:"Compare validation loss and curvature across regularization strengths.",assessment:"Explain how Hessian information relates to local minima and uncertainty."},
    {id:"ch5-mdn",title:"Mixture Density Networks",theory:"An MDN emits mixture weights, component means, and scales to model multimodal conditional densities.",python_lab:"Implement or run a Gaussian mixture density network.",experiment:"Compare MDN and single-Gaussian outputs on multimodal targets.",assessment:"Interpret each MDN output and negative log-likelihood."}
  ]},
  {chapterId:"chapter-6", topics:[
    {id:"ch6-kernels",title:"Kernel Functions and the Kernel Trick",theory:"A kernel evaluates feature-space inner products implicitly, allowing nonlinear algorithms through similarity.",python_lab:"Construct linear, polynomial, and RBF Gram matrices.",experiment:"Sweep RBF width and compare representation smoothness.",assessment:"Explain positive semidefinite kernels and when explicit features are avoided."},
    {id:"ch6-rbf",title:"Radial Basis Functions",theory:"RBF basis functions localize according to distance from centers and can be adapted or fixed.",python_lab:"Fit RBF regression and vary center selection and width.",experiment:"Compare interpolation and regularized RBF fits.",assessment:"Explain center, width, and regularization roles."},
    {id:"ch6-gp",title:"Gaussian Processes",theory:"A GP defines a distribution over functions using mean and covariance functions.",python_lab:"Compute GP posterior mean/covariance for observed points.",experiment:"Change covariance length scale/noise and visualize uncertainty.",assessment:"Derive conditional GP predictions and interpret variance."}
  ]},
  {chapterId:"chapter-7", topics:[
    {id:"ch7-margin",title:"Maximum-Margin Classification",theory:"Maximum-margin learning chooses a boundary maximizing separation from training observations.",python_lab:"Fit hard/soft-margin SVM models and plot boundaries.",experiment:"Change C and inspect margin violations/support vectors.",assessment:"Explain primal constraints and geometric margin."},
    {id:"ch7-svm-dual",title:"SVM Dual and Kernels",theory:"The dual representation depends on pairwise kernels and sparse nonnegative coefficients.",python_lab:"Train kernel SVM and inspect support-vector coefficients.",experiment:"Compare linear/RBF kernels and support-vector counts.",assessment:"Explain KKT/complementary slackness and sparsity."},
    {id:"ch7-rvm",title:"Relevance Vector Machines",theory:"RVM uses sparsity-inducing Bayesian priors and typically retains relevance vectors.",python_lab:"Fit an RVM if available or compare sparse RVM/SVM concepts.",experiment:"Compare retained vectors and predictive uncertainty.",assessment:"Contrast RVM probabilistic sparsity with SVM support vectors."}
  ]},
  {chapterId:"chapter-8", topics:[
    {id:"ch8-directed",title:"Directed Graphical Models",theory:"A Bayesian network factorizes into parent-conditional distributions and encodes directed dependencies.",python_lab:"Construct a small DAG and enumerate a joint distribution.",experiment:"Add/remove arrows and compare conditional independence.",assessment:"Derive p(x) factorization and explain d-separation."},
    {id:"ch8-undirected",title:"Undirected Models",theory:"Markov random fields factorize over cliques using positive potentials and a partition function.",python_lab:"Implement small clique potentials and normalize.",experiment:"Compare strong/weak potentials and resulting marginals.",assessment:"Explain normalization and local Markov properties."},
    {id:"ch8-message-passing",title:"Exact and Approximate Inference",theory:"Factor graphs expose local factors; sum-product computes marginals and max-product finds MAP configurations.",python_lab:"Implement variable elimination or tree message passing.",experiment:"Compare exact and loopy belief propagation.",assessment:"Explain message equations and limitations on cycles."}
  ]},
  {chapterId:"chapter-9", topics:[
    {id:"ch9-mixtures",title:"Mixture Models",theory:"Mixtures combine component densities using mixing coefficients for heterogeneous populations.",python_lab:"Fit a Gaussian mixture and visualize components.",experiment:"Sweep component count and initialization.",assessment:"Explain identifiability and singularities."},
    {id:"ch9-em",title:"Expectation Maximization",theory:"EM alternates responsibility estimation and parameter updates by optimizing a latent-variable lower bound.",python_lab:"Implement Gaussian-mixture E-step and M-step.",experiment:"Compare convergence for initializations and component counts.",assessment:"Derive responsibilities and one M-step update."},
    {id:"ch9-model-selection",title:"Mixture Complexity",theory:"More components can improve fit but require validation or information criteria to control complexity.",python_lab:"Compute held-out likelihood/BIC for component counts.",experiment:"Compare training and validation likelihood.",assessment:"Explain trade-offs in mixture component selection."}
  ]},
  {chapterId:"chapter-10", topics:[
    {id:"ch10-variational",title:"Variational Inference",theory:"Variational inference approximates a posterior by optimizing a tractable family against KL divergence.",python_lab:"Implement a coordinate-update or simple mean-field approximation.",experiment:"Compare exact and variational marginals.",assessment:"Derive evidence decomposition and ELBO."},
    {id:"ch10-mean-field",title:"Mean-Field Factorization",theory:"Mean-field chooses independent factors that optimize the variational lower bound.",python_lab:"Update independent factors for a small conjugate model.",experiment:"Compare correlated data with mean-field approximations.",assessment:"Explain why factorized approximations can underestimate uncertainty."},
    {id:"ch10-expectation-propagation",title:"Expectation Propagation",theory:"EP matches moments of local approximate factors and distributes information iteratively.",python_lab:"Trace cavity and moment-matching updates on a simple model.",experiment:"Compare EP and mean-field approximations.",assessment:"Explain divergence objective and moment matching."}
  ]},
  {chapterId:"chapter-11", topics:[
    {id:"ch11-monte-carlo",title:"Monte Carlo Estimation",theory:"Monte Carlo estimates integrals or expectations using random samples.",python_lab:"Estimate means/areas and Monte Carlo standard error.",experiment:"Compare sample sizes and proposal distributions.",assessment:"Explain unbiasedness and effective sample size."},
    {id:"ch11-rejection-importance",title:"Rejection and Importance Sampling",theory:"Proposal distributions with known envelopes or weights represent target expectations.",python_lab:"Implement rejection and normalized importance sampling.",experiment:"Diagnose acceptance and weight degeneracy.",assessment:"Derive acceptance probability or importance weighting."},
    {id:"ch11-mcmc",title:"MCMC",theory:"MCMC constructs a Markov chain whose stationary distribution is the target.",python_lab:"Implement Metropolis-Hastings or Gibbs sampling.",experiment:"Compare mixing, burn-in, and autocorrelation.",assessment:"Explain detailed balance and convergence diagnostics."}
  ]},
  {chapterId:"chapter-12", topics:[
    {id:"ch12-pca",title:"Principal Component Analysis",theory:"PCA finds orthogonal directions of maximum variance or minimum reconstruction error.",python_lab:"Compute covariance eigenvectors and project data.",experiment:"Plot explained variance and reconstruction error.",assessment:"Derive PCA objective and interpret components."},
  {id:"ch12-probabilistic-pca",title:"Probabilistic PCA",theory:"Probabilistic PCA is a linear-Gaussian latent-variable model.",python_lab:"Fit PPCA parameters and inspect latent posteriors.",experiment:"Compare PPCA and classical PCA behavior.",assessment:"Explain model assumptions and latent posterior."},
  {id:"ch12-factor-analysis",title:"Factor Analysis",theory:"Factor analysis separates shared latent structure from variable-specific noise.",python_lab:"Compare factor-analysis and PPCA covariance forms.",experiment:"Change latent dimension/noise and compare reconstruction.",assessment:"Explain differences in covariance constraints."}
  ]},
  {chapterId:"chapter-13", topics:[
    {id:"ch13-hmm",title:"Hidden Markov Models",theory:"HMMs combine Markov latent transitions with observation emissions.",python_lab:"Implement forward probability and Viterbi decoding.",experiment:"Change transitions/emissions and inspect state sequences.",assessment:"Derive forward recursion and Viterbi recurrence."},
  {id:"ch13-linear-state-space",title:"Linear State-Space Models",theory:"Gaussian state-space models evolve latent states and emit noisy observations.",python_lab:"Implement Kalman prediction/update on synthetic data.",experiment:"Compare process and observation noise.",assessment:"Explain prediction and measurement update equations."},
  {id:"ch13-sequential-inference",title:"Sequential Inference",theory:"Filtering estimates current latent state, while smoothing uses observations across time.",python_lab:"Compare filtering, smoothing, and MAP decoding.",experiment:"Evaluate latency and accuracy trade-offs.",assessment:"Explain difference among filtering, smoothing, and decoding."}
  ]},
  {chapterId:"chapter-14", topics:[
    {id:"ch14-model-averaging",title:"Bayesian Model Averaging",theory:"Predictions are weighted by posterior model evidence rather than selecting one model.",python_lab:"Weight candidate-model predictions using marginal-likelihood proxies.",experiment:"Compare model selection and averaging.",assessment:"Explain posterior model weights and their limitations."},
  {id:"ch14-committees",title:"Committees and Ensembles",theory:"Aggregating diverse models can reduce variance and sometimes bias.",python_lab:"Train/bootstrap models and compare averaging.",experiment:"Compare ensemble size and diversity.",assessment:"Explain conditions under which ensembles improve."},
  {id:"ch14-boosting-mixtures",title:"Boosting and Conditional Mixtures",theory:"Boosting adds sequential learners; mixtures of experts routes inputs to specialized experts.",python_lab:"Implement basic additive boosting or a mixture-of-experts prototype.",experiment:"Compare boosting and averaging on difficult regions.",assessment:"Contrast sequential correction with input-dependent gating."}
  ]}
] AS chapterRow
MATCH (chapter:Chapter {id: chapterRow.chapterId})
UNWIND chapterRow.topics AS topicRow
MERGE (topic:Topic {id: topicRow.id})
SET topic.title = topicRow.title,
    topic.theory = topicRow.theory,
    topic.python_lab = topicRow.python_lab,
    topic.experiment = topicRow.experiment,
    topic.assessment = topicRow.assessment
MERGE (chapter)-[:HAS_TOPIC]->(topic);

UNWIND [
  {id:"ch1-polynomial-curve-fitting",overview:"Polynomial curve fitting shows how a fixed family of basis functions turns raw inputs into a parameterized prediction problem. It separates the hypothesis class from the fitted parameters and makes model complexity visible: degree, coefficient count, basis scaling, and data size interact to determine approximation error, variance, and identifiability.",key_ideas:["Linear coefficients do not imply a linear relationship in x.","Basis scaling affects numerical conditioning.","Training loss alone does not determine generalization."],misconceptions:["A lower training error always means a better model.","More parameters are automatically more expressive without cost.","A polynomial fit proves the underlying process is polynomial."],examples:["Interpolating noisy observations","Comparing degree 1, 3, and 9 fits","Rescaling x before fitting"],connections:["Least Squares","Regularization","Model Selection"]},
  {id:"ch1-overfitting",overview:"Overfitting occurs when a model captures sample-specific noise or incidental structure more strongly than stable underlying structure. Regularization introduces assumptions about parameter size or smoothness and therefore changes both the fitted solution and effective complexity; the appropriate trade-off is established with held-out or validation evidence rather than training loss alone.",key_ideas:["Bias and variance trade off.","Regularization changes effective complexity.","Validation must remain independent of model selection."],misconceptions:["Regularization always improves accuracy.","A perfect training curve indicates discovery.","Overfitting can be diagnosed only from coefficients."],examples:["Validation curve versus degree","Ridge λ sweep","Early stopping"],connections:["Polynomial Curve Fitting","Cross-validation","Bias-Variance"]},
  {id:"ch1-likelihood",overview:"Maximum likelihood selects parameters that make the observed targets most probable under an assumed probability model. For Gaussian target noise with fixed variance, maximizing likelihood produces the sum-of-squares objective; changing the noise model or variance assumptions changes the appropriate loss.",key_ideas:["A likelihood is a function of parameters for fixed data.","Noise assumptions determine the objective.","Least squares and MLE are linked, not identical concepts."],misconceptions:["Likelihood is the probability of parameters.","Least squares assumes no probability model.","Maximum likelihood always represents uncertainty."],examples:["Gaussian-noise parameter fitting","Laplace or Laplace-like error models","Comparing residual objectives"],connections:["Gaussian Distribution","Regression","Bayesian Inference"]},
  {id:"ch2-gaussian",overview:"The Gaussian distribution is a central parametric density because of analytical properties, closure under many linear transformations, and the central role of mean and covariance. In multiple dimensions, marginal and conditional distributions remain Gaussian under joint Gaussian assumptions, but covariance structure is more important than merely inspecting each variable separately.",key_ideas:["Mean locates mass and covariance describes spread and association.","Marginals and conditionals have closed forms for joint Gaussians.","Empirical covariance estimates are sensitive to scale and sample size."],misconceptions:["Gaussian means independent or identically shaped variables.","Covariance zero always implies independence.","The bell shape alone proves Gaussianity."],examples:["Univariate height-like measurements","Correlated multivariate features","Conditional Gaussian prediction"],connections:["Covariance","Marginalization","Linear Regression"]},
  {id:"ch2-bayesian-distributions",overview:"Bayesian updating expresses learning as revision of a probability distribution over unknown quantities. The prior encodes assumptions, the likelihood describes data generation, and the posterior combines both; conjugate families make this combination analytically convenient, while posterior concentration and prior influence depend on evidence strength.",key_ideas:["Prior and likelihood are both model choices.","The posterior is proportional to prior times likelihood.","Conjugacy is computational convenience, not a universal requirement."],misconceptions:["Diffuse priors are always noninformative.","Bayesian updating requires a conjugate prior.","A posterior mean is the only useful summary."],examples:["Beta-Bernoulli belief update","Gaussian mean with known variance","Sequential versus batch updating"],connections:["Bayes' Theorem","Conjugate Priors","Posterior Prediction"]},
  {id:"ch2-discrete-distributions",overview:"Discrete distributions assign probability to countable outcomes rather than intervals. Bernoulli, Binomial, and Multinomial models differ in whether an observation is one trial, repeated binary trials, or one allocation among categories; assumptions about independence, identical trials, and fixed category probabilities must be checked.",key_ideas:["Support is part of the model.","Counts require a fixed number of trials or observations.","Sufficient statistics summarize repeated samples."],misconceptions:["Binomial and Multinomial are interchangeable.","Observed frequencies are true probabilities.","A categorical model requires ordering categories."],examples:["Binary success/failure","Dice-category counts","Word-category frequencies"],connections:["Likelihood","Beta and Dirichlet Priors","Maximum Likelihood"]},
  {id:"ch3-basis-models",overview:"Basis-function models keep fitting linear in the coefficients while allowing nonlinear dependence on inputs. The choice, number, location, and scale of basis functions determine approximation capacity and conditioning; a model can be nonlinear in x and still be solved as a linear least-squares problem in w.",key_ideas:["Linear in parameters is distinct from linear in inputs.","Basis choice encodes inductive assumptions.","Ill-scaled bases create numerical conditioning problems."],misconceptions:["Polynomial bases are the only nonlinear bases.","A design matrix necessarily implies a linear physical relationship.","Basis count alone measures overfitting."],examples:["Polynomial basis","Gaussian radial basis","Sigmoidal basis"],connections:["Design Matrix","Regularization","Polynomial Regression"]},
  {id:"ch3-regularization",overview:"Regularization adds prior or structural information to an objective so that fitting does not rely entirely on finite, noisy data. Squared-norm penalties shrink coefficients, sparsity penalties can eliminate components, and constrained optimization can be viewed through equivalent penalty parameters; the useful scale of λ depends on feature scaling and noise.",key_ideas:["Regularization changes both fit and parameter geometry.","Feature scaling changes penalty interpretation.","Validation separates fitting from model selection."],misconceptions:["Regularization removes the need for enough data.","One λ is universally appropriate.","Coefficients near zero always mean irrelevant features."],examples:["Ridge regression","Lasso-style sparsity","Validation λ sweep"],connections:["Prior Precision","Bias-Variance","Cross-validation"]},
  {id:"ch3-bayesian-regression",overview:"Bayesian linear regression treats weights as uncertain variables rather than fixed unknown constants. With conjugate Gaussian assumptions, the prior and likelihood produce a Gaussian posterior and predictive distribution; predictive uncertainty combines parameter uncertainty and observation noise and generally varies with input coverage.",key_ideas:["Posterior weight covariance depends on data and prior.","Predictive uncertainty includes weight uncertainty and noise.","Evidence can compare model or hyperparameter choices."],misconceptions:["A confidence band is only observation noise.","Posterior uncertainty always grows far from data.","Bayesian models guarantee calibrated predictions."],examples:["Posterior over lines","Input-dependent predictive intervals","Evidence for basis complexity"],connections:["Gaussian Conjugacy","Predictive Distribution","Evidence Approximation"]},
  {id:"ch4-discriminants",overview:"Discriminant methods construct a boundary or class score rather than necessarily modeling each full class-conditional density. Least-squares, Fisher, and perceptron approaches illustrate different geometric or loss criteria, and their behavior can differ substantially from posterior probability estimates, especially with outliers or unbalanced classes.",key_ideas:["A boundary and a calibrated probability are different objects.","Projection criteria optimize class geometry differently.","Decision threshold and class cost are separate choices."],misconceptions:["A discriminant score is automatically a probability.","Fisher LDA is always a Gaussian generative classifier.","All linear boundaries have equal robustness."],examples:["Two-group projection","Outlier-sensitive least squares","Perceptron update"],connections:["Fisher Criterion","Generative Models","Decision Boundaries"]},
  {id:"ch4-logistic",overview:"Logistic and softmax models are discriminative probabilistic classifiers. A linear score is transformed into binary or multiclass probabilities, with cross-entropy or maximum-likelihood objectives preferred to ordinary least squares for classification; calibrated probabilities depend on model and data assumptions, not merely accurate argmax labels.",key_ideas:["Sigmoid and softmax preserve class ordering while normalizing scores.","Cross-entropy penalizes confident wrong predictions.","Multiclass softmax has a parameterization redundancy."],misconceptions:["Softmax confidence is inherently calibrated.","The maximum probability is always the correct decision.","Logistic regression can learn only linear decision boundaries."],examples:["Binary risk probability","Multiclass digit labels","Threshold-cost trade-offs"],connections:["Sigmoid","IRLS","Cross-entropy"]},
  {id:"ch4-generative",overview:"Generative classifiers model how features are produced within each class and combine class-conditionals with class priors using Bayes' theorem. Shared or class-specific covariance assumptions create different decision surfaces, while poor density assumptions can dominate excellent fitted densities at the expense of classification.",key_ideas:["A generative model supplies p(x|C) and p(C).","Posterior probabilities require normalization across classes.","Covariance assumptions strongly affect boundaries."],misconceptions:["All generative classifiers assume Gaussian data.","Naive independence means variables are independent in the population.","Generative is always more interpretable than discriminative."],examples:["Gaussian class-conditionals","Naive Bayes","Shared-covariance LDA"],connections:["Bayes' Theorem","Gaussian Distributions","Posterior Class Probability"]},
  {id:"ch5-forward-backprop",overview:"Forward propagation evaluates a network as a composition of differentiable affine and nonlinear functions. Backpropagation applies the chain rule in reverse to reuse derivatives and compute gradients efficiently for all parameters; correct implementation, numerical scaling, and gradient checking are essential because a network is locally differentiable even when its objective landscape is highly nonconvex.",key_ideas:["Each hidden unit combines a linear preactivation and activation.","Backpropagation is efficient reverse-mode differentiation.","Initialization and scaling affect optimization."],misconceptions:["Backpropagation changes forward predictions.","A gradient of zero guarantees a global optimum.","Backpropagation is only for sigmoid networks."],examples:["Small fully connected network","Numerical gradient check","Mini-batch gradient"],connections:["Chain Rule","Forward Propagation","Network Gradient"]},
  {id:"ch5-hessian-regularization",overview:"The Hessian describes local curvature and parameter sensitivity. It informs optimization, saddle-point detection, regularization, and approximate Bayesian methods, but full construction is expensive for modern networks. Weight decay and early stopping constrain effective complexity, although they operate through different mechanisms and require careful validation.",key_ideas:["The Hessian has curvature in every parameter direction.","Low Hessian curvature can indicate flat solutions.","Regularization and early stopping can have similar empirical effects."],misconceptions:["A positive Hessian everywhere proves the global objective is convex.","Early stopping is independent of validation data.","Weight decay is identical to weight pruning."],examples:["Hessian-vector product","Local minima versus saddles","Weight-decay sweep"],connections:["Gradient Descent","Curvature","Weight Decay"]},
  {id:"ch5-mdn",overview:"A mixture density network uses a neural network to parameterize a conditional mixture distribution. Rather than predicting one mean and variance, it can represent multiple plausible outcomes through component weights, locations, and scales; likelihood training requires stable softmax and scale parameterizations and is sensitive to degenerate components.",key_ideas:["The network outputs a conditional distribution, not only a point prediction.","Mixing coefficients sum to one.","Component collapse is a practical failure mode."],misconceptions:["MDNs are only useful for multimodal one-dimensional data.","More components always improve the conditional model.","A mixture mean summarizes the whole predictive distribution."],examples:["Forward prediction on multimodal targets","Component responsibility plots","Mixture negative log-likelihood"],connections:["Mixture Models","Negative Log-Likelihood","Neural Networks"]},
  {id:"ch6-kernels",overview:"Kernel methods replace inner products in implicit feature space with a kernel function. A valid kernel encodes similarity and produces positive-semidefinite Gram matrices, allowing algorithms that depend only on inner products to represent nonlinear structure without constructing potentially enormous feature vectors.",key_ideas:["k(x,x') = φ(x)ᵀφ(x') may be computed indirectly.","The Gram matrix organizes training similarities.","Positive semidefinite structure is central to Mercer kernels."],misconceptions:["Every similarity function is a valid kernel.","A kernel uniquely determines an interpretable feature map.","Kernelization removes all computational scaling costs."],examples:["Linear and polynomial kernels","RBF similarity","Kernel composition"],connections:["Feature Maps","Gram Matrix","Dual Representation"]},
  {id:"ch6-rbf",overview:"Radial basis functions produce localized responses determined by distance to centers. Width controls locality, center placement controls coverage, and regularization controls interpolation versus smoothing; RBF networks and Gaussian kernels are related concepts but should not be treated as identical models.",key_ideas:["Width changes effective receptive-field size.","Centers determine where the representation has structure.","Too few centers or too narrow widths can under/overfit."],misconceptions:["A larger RBF width always creates smoother but better predictions.","RBF centers must equal all training points.","RBF and Gaussian process models are exactly the same."],examples:["Fixed-center RBF regression","Cluster-selected centers","Gaussian kernel smoothing"],connections:["Kernel Functions","Feature Maps","Gaussian Processes"]},
  {id:"ch6-gp",overview:"A Gaussian process is a distribution over functions characterized by a mean and covariance function. Conditioning a GP prior on observations yields closed-form predictive mean and covariance for Gaussian likelihood assumptions, while kernel choice and length/noise hyperparameters control assumptions about smoothness and uncertainty.",key_ideas:["The covariance function encodes prior function similarity.","Posterior uncertainty changes with observed coverage.","Hyperparameter selection changes model assumptions."],misconceptions:["A GP is simply nonlinear regression.","The shaded band is always exact aleatoric uncertainty.","A GP scales easily to every dataset."],examples:["One-dimensional interpolation","Length-scale comparison","Noisy observations"],connections:["Covariance Functions","Bayesian Regression","Kernel Substitution"]},
  {id:"ch7-margin",overview:"Maximum-margin classification seeks a decision boundary with the largest minimum geometric clearance from training observations. Hard-margin formulations require separable data, while soft-margin SVMs permit violations and balance margin width against C-weighted loss; the margin is defined in feature space and depends on scaling.",key_ideas:["The geometric margin is scale-normalized.","C trades margin width against violations.","Support vectors determine the boundary."],misconceptions:["Maximum margin is the same as maximizing Euclidean distance from raw axes in every feature.","A soft-margin SVM always performs better.","All training points contribute equally."],examples:["Linearly separable boundary","Noisy overlap","Feature scaling effects"],connections:["Primal SVM","Slack Variables","Support Vectors"]},
  {id:"ch7-svm-dual",overview:"The SVM dual represents training as a quadratic problem over dual coefficients and pairwise kernels. Sparse coefficients and KKT complementary slackness identify support vectors; kernels can make the representation nonlinear in input space while remaining finite in training-objective dimensions.",key_ideas:["The dual depends on labels and kernel products.","Support vectors have nonzero or boundary-relevant coefficients.","Kernel choice and C jointly determine representation."],misconceptions:["Zero dual coefficient always means the observation is irrelevant for every decision.","Solving the dual is independent of the primal margin.","SVM kernels work without positive-semidefinite assumptions."],examples:["Dual coefficient visualization","Linear versus RBF SVM","Support-vector count"],connections:["Dual Problem","KKT Conditions","Kernel Methods"]},
  {id:"ch7-rvm",overview:"The relevance vector machine is a sparse Bayesian kernel model that places sparsity-inducing priors over basis weights. It can provide predictive distributions and typically uses fewer relevance vectors than support-vector solutions, while requiring different optimization/inference procedures and avoiding the SVM's explicit hinge-loss margin formulation.",key_ideas:["Sparsity arises from hierarchical priors.","Relevance vectors need not coincide with support vectors.","RVM training and predictions are probabilistic."],misconceptions:["RVM and SVM are the same sparse model.","Fewer vectors always mean better predictions.","A relevance vector is defined only by margin distance."],examples:["Sparse regression basis","Prediction with uncertainty","SVM/RVM comparison"],connections:["Automatic Relevance Determination","Kernel Basis","Bayesian Inference"]},
  {id:"ch8-directed",overview:"Directed graphical models encode joint distributions through parent-conditional factors. The graph exposes assumptions about causal or probabilistic dependence, but an arrow should not automatically be interpreted as proven causation; d-separation describes conditional independence implied by the graph.",key_ideas:["A node factorizes conditionally on parents.","DAG structure implies factorization constraints.","D-separation differs by observed collider paths."],misconceptions:["Every edge proves causality.","A graph with more edges is always more accurate.","Conditional independence is visible only from direct adjacency."],examples:["Medical symptom network","Naive Bayes DAG","Collider/fork/chain"],connections:["D-separation","Conditional Independence","Directed Factorization"]},
  {id:"ch8-undirected",overview:"Undirected graphical models represent compatibility between variables through clique potentials rather than directed conditional distributions. Normalization requires a partition function, and global probability depends on local potentials only up to a normalizing constant; local graph structure can differ from causal interpretation.",key_ideas:["Clique potentials express local compatibility.","Partition functions normalize a global distribution.","Undirected conditional independence follows graph separation."],misconceptions:["Potentials are probabilities for individual cliques.","A partition function can be ignored for every inference task.","Undirected edges are simply bidirectional causal arrows."],examples:["Binary grid model","Clique potential comparison","Local Markov property"],connections:["Markov Random Fields","Partition Function","Factor Graphs"]},
  {id:"ch8-message-passing",overview:"Factor graphs make factorization explicit and permit local message-passing algorithms. Sum-product propagates summaries for marginalization on acyclic graphs, max-product replaces sums with maxima for MAP computation, and loopy variants can be approximate; exact inference cost depends strongly on graph width.",key_ideas:["Messages summarize dependency through factors.","Sum and max distinguish marginal and MAP inference.","Cycles prevent a simple acyclic schedule."],misconceptions:["Loopy belief propagation is always exact.","Max-product directly normalizes posterior probabilities.","Message passing scales independently of treewidth."],examples:["Tree marginalization","Most-probable state","Loopy convergence"],connections:["Factor Graphs","Variable Elimination","Junction Trees"]}
] AS row
MATCH (topic:Topic {id: row.id})
SET topic.overview = row.overview,
    topic.key_ideas = row.key_ideas,
    topic.misconceptions = row.misconceptions,
    topic.examples = row.examples,
    topic.connections = row.connections;

UNWIND [
  {id:"ch9-mixtures",overview:"Mixture models represent a distribution as a weighted combination of component densities. They can capture heterogeneous subpopulations or multiple modes, but labels are latent and the likelihood can have symmetries, local maxima, and degenerate solutions.",key_ideas:["Mixing coefficients define component prevalence.","Responsibilities are posterior component probabilities.","Component count controls complexity."],misconceptions:["Clusters and mixture components are always identical.","A mixture with a higher likelihood is always better.","EM is guaranteed to find the global optimum."],examples:["Gaussian mixture","Categorical mixture","Density with separated modes"],connections:["Responsibilities","EM","Latent Variables"]},
  {id:"ch9-em",overview:"Expectation maximization is an iterative incomplete-data optimization method. The E-step computes latent posteriors or expected sufficient statistics under current parameters, and the M-step maximizes the complete-data lower bound; monotonic improvement is expected under standard assumptions.",key_ideas:["EM optimizes a latent-variable lower bound.","The E-step estimates hidden statistics.","The M-step updates parameters."],misconceptions:["EM performs gradient descent directly.","EM always converges to the global optimum.","Responsibilities are fixed cluster labels."],examples:["Gaussian-mixture EM","Multinomial mixture","Missing-label update"],connections:["Lower Bounds","Responsibilities","Maximum Likelihood"]},
  {id:"ch9-model-selection",overview:"Mixture complexity must be chosen against overfitting and identification. Training likelihood can favor additional components, while validation, BIC, or held-out predictive evidence provides a different criterion; criteria and assumptions should be stated rather than substituted blindly.",key_ideas:["Training likelihood alone rewards added flexibility.","Criteria make different asymptotic approximations.","Initialization and local maxima affect comparison."],misconceptions:["One component count is objectively optimal.","BIC is always equivalent to cross-validation.","Unsupervised and predictive goals have identical selection criteria."],examples:["BIC component sweep","Held-out mixture likelihood","Cross-validation"],connections:["Mixture Models","EM","Model Selection"]},
  {id:"ch10-variational",overview:"Variational inference approximates an intractable posterior with a tractable family. Maximizing the evidence lower bound minimizes information loss relative to the chosen family, usually measured as a form of KL divergence; approximation quality depends on both objective and representational constraints.",key_ideas:["ELBO is evidence minus KL divergence.","Variational optimization may be more scalable than exact inference.","Factorized families can miss posterior correlations."],misconceptions:["Variational inference always gives exact posteriors.","ELBO maximization and posterior KL minimization are identical directions for every parameterization.","A higher ELBO guarantees calibrated uncertainty."],examples:["Mean-field Gaussian approximation","Coordinate ascent","ELBO tracking"],connections:["KL Divergence","ELBO","Posterior Approximation"]},
  {id:"ch10-mean-field",overview:"Mean-field inference assumes an approximate posterior factorizes across groups of variables. This converts a global posterior problem into coupled lower-dimensional updates; the independence assumption can underestimate correlations or overstate certainty even if the ELBO is optimized successfully.",key_ideas:["Factorization is an explicit approximation.","Updates depend on expected sufficient statistics.","Correlations in the exact posterior are not represented."],misconceptions:["Independent factors mean variables are independent in the model.","Mean-field is always coordinate ascent.","Converged updates imply exact inference."],examples:["Ising or spin model","Independent latent factors","Correlated Gaussian approximation"],connections:["Variational Inference","KL Divergence","Coordinate Ascent"]},
  {id:"ch10-expectation-propagation",overview:"Expectation propagation approximates posterior factors by iterative local moment matching. It distributes information through factors and cavities, often differing from mean-field in whether global or local consistency is emphasized; EP can be unstable and is not always guaranteed to minimize a simple tractable objective.",key_ideas:["EP matches moments in local approximate posteriors.","Cavity distributions remove one factor.","Division and moment matching can be numerically unstable."],misconceptions:["EP is just mean-field with another name.","EP is guaranteed to converge.","Moment matching preserves every posterior property."],examples:["Noisy observation factors","Logistic factor approximation","EP versus Laplace"],connections:["Moment Matching","Variational Inference","Local Approximations"]},
  {id:"ch11-monte-carlo",overview:"Monte Carlo estimation approximates expectations or integrals by random samples. Estimator bias, variance, dependence, and effective sample size are central: nominal sample count may overstate information when samples are correlated or a proposal poorly covers the target.",key_ideas:["Monte Carlo errors decrease with effective independent samples.","Random estimators require uncertainty summaries.","Variance depends on target and proposal."],misconceptions:["Large Monte Carlo sample size guarantees accuracy.","Random means independent.","MCMC estimates are independent observations."],examples:["Integrating a bounded function","Posterior predictive expectation","Monte Carlo standard error"],connections:["Sampling","Expectation","Effective Sample Size"]},
  {id:"ch11-rejection-importance",overview:"Rejection and importance sampling use proposal distributions to represent a target. Rejection accepts proposals according to an envelope-based probability, while importance sampling reweights proposals; both depend strongly on proposal-target overlap and can become inefficient or unstable in high dimensions.",key_ideas:["Proposal coverage determines efficiency.","Importance weights correct proposal mismatch.","Acceptance or weight degeneracy diagnoses poor proposals."],misconceptions:["Any proposal distribution works equally well.","Normalized importance weights are always reliable.","High acceptance always means low estimator variance."],examples:["Rejection around a bounded target","Self-normalized importance weights","Heavy-tail proposal"],connections:["Proposal Distribution","Acceptance Probability","Effective Sample Size"]},
  {id:"ch11-mcmc",overview:"Markov chain Monte Carlo constructs a dependent sequence whose stationary distribution approximates a target. Metropolis-Hastings and Gibbs differ in proposal construction, while burn-in, mixing, autocorrelation, detailed balance, and diagnostics determine whether finite-chain summaries are credible.",key_ideas:["Stationarity is not sufficient to guarantee quick mixing.","Correlated chains have less effective information.","Diagnostics are evidence, not proof of convergence."],misconceptions:["A converged-looking trace proves stationarity.","A large chain removes poor proposal design.","Burn-in discards all useful learning."],examples:["Metropolis-Hastings random walk","Gibbs for conjugate blocks","Autocorrelation and chain mixing"],connections:["Detailed Balance","Stationarity","Posterior Sampling"]},
  {id:"ch12-pca",overview:"Principal component analysis identifies orthogonal directions that maximize variance or, equivalently under reconstruction conditions, minimize squared reconstruction error. It is sensitive to centering and feature scaling, and principal components are representations rather than necessarily causal latent variables.",key_ideas:["PCA is linear and unsupervised.","Components are ordered covariance eigenvectors.","Explained variance is scale-dependent."],misconceptions:["PCA always removes noise.","The highest components are always semantically meaningful.","PCA is invariant to scaling."],examples:["Correlated feature compression","Scree plot","Image reconstruction"],connections:["Covariance","Eigenvectors","Dimensionality Reduction"]},
  {id:"ch12-probabilistic-pca",overview:"Probabilistic PCA interprets data as a linear Gaussian latent-variable model with isotropic or structured observation noise. It connects maximum-likelihood projection to posterior latent coordinates and can be fitted when dimensions differ, although the latent representation remains subject to rotation and model assumptions.",key_ideas:["Observed data are latent coordinates plus Gaussian noise.","PPCA has a probabilistic generative interpretation.","Noise and latent covariance interact."],misconceptions:["PPCA and PCA always give identical coordinates.","Latent dimensions are uniquely identifiable.","Probabilistic implies uncertainty is guaranteed calibrated."],examples:["Low-dimensional latent recovery","Noisy high-dimensional observations","Missing dimension behavior"],connections:["Linear Gaussian Models","PCA","EM"]},
  {id:"ch12-factor-analysis",overview:"Factor analysis separates shared low-dimensional latent structure from variable-specific noise. Unlike isotropic-noise PPCA, its noise covariance can have separate diagonal components, making assumptions and identifiability especially important; factor rotation and scaling can alter representation.",key_ideas:["Shared factors explain covariance structure.","Specific noise is separate by variable.","Factor rotation changes representation, not explained covariance."],misconceptions:["Factors are automatically observable concepts.","More factors always improve interpretation.","Factor analysis and PPCA are only noise-model variants."],examples:["Psychometric factors","Stock co-movement","Diagonal noise comparison"],connections:["Latent Variables","Covariance","PPCA"]},
  {id:"ch13-hmm",overview:"Hidden Markov models represent discrete hidden-state sequences whose transitions are Markov and whose observations are emitted conditionally. Forward and backward recurrences provide likelihood and smoothing, while Viterbi finds the most probable state path; state-label symmetry and model initialization remain practical issues.",key_ideas:["Transition and emission distributions define the model.","Forward filtering and backward smoothing differ.","Viterbi is MAP path decoding, not marginal decoding."],misconceptions:["The most likely individual state is always on the Viterbi path.","HMM observations must be discrete.","Hidden states have objective real meanings."],examples:["Part-of-speech tagging","Weather-state sequence","Speech phoneme model"],connections:["Forward Algorithm","Viterbi","Dynamic Programming"]},
  {id:"ch13-linear-state-space",overview:"Linear Gaussian state-space models separate latent state dynamics from noisy observations. Kalman filtering performs recursive prediction and measurement update, while smoothing uses future observations and requires specified process and observation covariance models.",key_ideas:["Prediction and update are Gaussian conditioning steps.","Process and measurement noise have different roles.","Filtering and smoothing answer different questions."],misconceptions:["A Kalman filter assumes observations are identical to states.","Smoothed estimates are available in real time.","Covariance parameters can be ignored."],examples:["Object tracking","Sensor fusion","Linear dynamical system"],connections:["Gaussian Conditioning","Kalman Filter","State-Space Models"]},
  {id:"ch13-sequential-inference",overview:"Sequential inference chooses between filtering current latent state, smoothing earlier states using all observations, and decoding an optimal entire sequence. Each task has different timing, output, and computational implications, and uncertainty summaries should match the requested query.",key_ideas:["Filtering is causal or real-time.","Smoothing uses future evidence.","Decoding selects a state sequence rather than marginals."],misconceptions:["One posterior algorithm solves every sequential question.","MAP marginals are independent optimum states.","Smoothing cannot change earlier estimates."],examples:["Online monitoring","Offline tracking","Sequence decoding"],connections:["Forward-Backward","Kalman Smoothing","Viterbi"]},
  {id:"ch14-model-averaging",overview:"Bayesian model averaging weights predictions by posterior model evidence. It addresses model uncertainty but is sensitive to prior model probabilities and evidence approximations; averaging can improve robust prediction while not guaranteeing better calibration or interpretability.",key_ideas:["Model weights depend on prior and marginal likelihood.","Averaging differs from selecting the MAP model.","Evidence can be difficult to approximate."],misconceptions:["Equal model weights are always Bayesian.","Bayesian averaging always outperforms selection.","Marginal likelihood is independent of priors."],examples:["Polynomial degree averaging","Competing predictors","Predictive mixture"],connections:["Marginal Likelihood","Posterior Model Probability","Predictive Distribution"]},
  {id:"ch14-committees",overview:"Committee and ensemble methods combine multiple predictions to reduce variance or improve robustness. Diversity is important: correlated learners provide less benefit, and bagging, boosting, or averaging impose different assumptions and training procedures.",key_ideas:["Aggregation can reduce variance.","Diversity affects ensemble benefit.","Individual model calibration affects committee output."],misconceptions:["More models always improve accuracy.","Uncorrelated predictions are easy to guarantee.","An ensemble is automatically calibrated."],examples:["Bootstrap aggregating","Majority vote","Mean prediction"],connections:["Bias-Variance","Bagging","Model Diversity"]},
  {id:"ch14-boosting-mixtures",overview:"Boosting sequentially emphasizes deficiencies of previous learners, while mixtures of experts route inputs to specialized predictive components. Both combine models but encode different structures: boosting is additive sequential correction, whereas gating is a conditional choice among experts.",key_ideas:["Boosting changes future training emphasis.","Mixtures of experts use conditional gates.","Both require regularization or complexity control."],misconceptions:["Boosting simply averages independent models.","Mixtures of experts always outperform one global model.","Conditional gates identify objective experts."],examples:["AdaBoost-style sequential learners","Mixture-of-experts gate","Residual correction"],connections:["Additive Models","Gating Networks","Conditional Mixtures"]}
] AS row
MATCH (topic:Topic {id: row.id})
SET topic.overview = row.overview,
    topic.key_ideas = row.key_ideas,
    topic.misconceptions = row.misconceptions,
    topic.examples = row.examples,
    topic.connections = row.connections;

UNWIND [
  {
    id: "chapter-1",
    description: "Provides the conceptual and probabilistic foundations of pattern recognition and machine learning. It distinguishes supervised, unsupervised, and reinforcement settings; regression, classification, and density estimation; and training, validation, and test data. Polynomial curve fitting is used to introduce parameter fitting, least squares, maximum likelihood, regularization, model selection, bias, variance, overfitting, underfitting, generalization, and the distinction between descriptive fit and predictive capability.",
    themes: ["Pattern recognition", "Supervised learning", "Regression and classification", "Probability", "Decision theory", "Model complexity", "Overfitting", "Generalization"],
    topics: ["Polynomial curve fitting", "Least squares", "Maximum likelihood", "Gaussian noise", "Regularization", "Cross-validation", "Training and test error", "Curse of dimensionality", "Bayesian inference"],
    mathematical_focus: "Linear-in-parameters polynomial models, sum-of-squares error, Gaussian likelihood, parameter estimation, regularized error functions, and trade-offs among fit, complexity, and generalization.",
    applications: "Curve fitting, value prediction, introductory classification, model-comparison experiments, and understanding why flexible models may fail on unseen data."
  },
  {
    id: "chapter-2",
    description: "Develops the probability distributions used throughout PRML. It covers binary and discrete variables, Bernoulli and multinomial distributions, Gaussian distributions, maximum-likelihood estimation, conjugate priors, posterior updates, exponential-family structure, and limitations of common parametric models. The chapter establishes how densities, likelihoods, priors, posteriors, expectations, covariance, marginalization, and conditionalization support later regression, classification, and latent-variable methods.",
    themes: ["Discrete distributions", "Continuous distributions", "Gaussian models", "Conjugate inference", "Exponential family", "Bayesian updating", "Nonparametric density estimation"],
    topics: ["Bernoulli distribution", "Binomial distribution", "Multinomial distribution", "Beta and Dirichlet priors", "Gaussian distribution", "Multivariate Gaussian", "Maximum likelihood", "Bayesian inference", "Mixtures", "Kernel density estimation"],
    mathematical_focus: "Distribution functions, likelihoods, sufficient statistics, conjugacy, marginal and conditional distributions, covariance, posterior normalization, and exponential-family parameters.",
    applications: "Feature distributions, binary and categorical modeling, Gaussian parameter estimation, Bayesian updating, density estimation, and probabilistic preprocessing."
  },
  {
    id: "chapter-3",
    description: "Introduces linear models for regression using linear combinations of fixed basis functions. It derives least squares and maximum likelihood, regularized least squares, discriminative and probabilistic prediction, Bayesian linear regression, conjugate priors, posterior weights, predictive distributions, evidence approximation, and automatic complexity control. Key distinctions include parametric point estimates, posterior distributions, epistemic uncertainty, basis-function flexibility, and the relationship among regularization, prior precision, and marginal likelihood.",
    themes: ["Basis-function regression", "Least squares", "Regularization", "Bayesian regression", "Predictive uncertainty", "Model evidence", "Model selection"],
    topics: ["Linear basis models", "Polynomial and Gaussian bases", "Maximum likelihood", "Ridge regression", "Sequential learning", "Bayesian weights", "Posterior distributions", "Predictive distributions", "Evidence approximation", "Empirical Bayes"],
    mathematical_focus: "Design matrices, normal equations, quadratic error surfaces, Gaussian conjugacy, posterior covariance, predictive variance, eigenstructure, evidence, and basis-function design.",
    applications: "Curve and trend prediction, feature-based regression, regularized modeling, interval estimation, active uncertainty handling, and automatic regularization selection."
  },
  {
    id: "chapter-4",
    description: "Develops linear and probabilistic models for classification. It covers linear discriminant functions, least-squares classification, Fisher's discriminant, perceptrons, generative classification, Gaussian class-conditionals, logistic sigmoid and softmax models, maximum-likelihood fitting, iterative reweighted least squares, Laplace approximation, Bayesian logistic regression, and predictive probabilities. The chapter emphasizes the difference between discriminative and generative approaches and between fixed class labels and uncertainty-aware posterior probabilities.",
    themes: ["Discriminant functions", "Generative classification", "Discriminative classification", "Logistic and softmax models", "Decision boundaries", "Bayesian classification"],
    topics: ["Least-squares classification", "Fisher linear discriminant", "Perceptron", "Naive and Gaussian generative models", "Sigmoid", "Softmax", "Cross-entropy", "IRLS", "Laplace approximation", "Posterior predictive probabilities"],
    mathematical_focus: "Linear decision surfaces, scatter matrices, projection criteria, Bayes' theorem, class-conditional densities, sigmoid and softmax functions, convex cross-entropy, Hessians, and posterior approximation.",
    applications: "Binary and multiclass classification, document and image labels, risk categories, posterior class probabilities, and uncertainty-aware decision support."
  },
  {
    id: "chapter-5",
    description: "Introduces feed-forward neural networks as compositions of affine transformations and nonlinear activation functions. It develops network functions, forward propagation, differentiable error functions, backpropagation, gradient and Hessian calculations, optimization, regularization, early stopping, weight decay, Bayesian neural networks, and mixture density networks. The chapter connects network architecture to expressive capacity, local minima, curvature, overfitting, and conditional density modeling.",
    themes: ["Feed-forward networks", "Backpropagation", "Optimization", "Curvature", "Regularization", "Bayesian networks", "Conditional densities"],
    topics: ["Hidden units", "Activation functions", "Network design", "Error functions", "Chain rule", "Backpropagation", "Gradient descent", "Hessian analysis", "Weight decay", "Early stopping", "Bayesian parameters", "Mixture density networks"],
    mathematical_focus: "Matrix-valued compositions, chain-rule derivatives, Jacobians, Hessians, likelihood and cross-entropy objectives, optimization, regularized error, and conditional mixture parameterization.",
    applications: "Regression and classification, nonlinear feature learning, prediction surfaces, multimodal conditional densities, scientific modeling, and large-scale supervised learning."
  },
  {
    id: "chapter-6",
    description: "Introduces kernel methods by representing linear algorithms in feature space and replacing inner products with kernel functions. It covers dual representations, kernel construction, positive semidefinite kernels, polynomial and Gaussian kernels, radial basis functions, Nadaraya-Watson models, Gaussian processes, covariance functions, hyperparameters, and predictive uncertainty. The central theme is that expressive nonlinear models can be defined by similarity structure without explicitly constructing high-dimensional feature vectors.",
    themes: ["Kernel methods", "Dual representations", "Feature maps", "Radial basis functions", "Gaussian processes", "Nonparametric regression"],
    topics: ["Kernel trick", "Gram matrices", "Mercer kernels", "Kernel composition", "Polynomial and RBF kernels", "Dual variables", "Gaussian-process priors", "Covariance functions", "Hyperparameters", "Predictive distributions"],
    mathematical_focus: "Inner products, feature maps, positive semidefinite matrices, reproducing-kernel ideas, covariance algebra, marginal Gaussian distributions, and nonparametric conditional prediction.",
    applications: "Nonlinear regression, similarity-based prediction, spatial and time-series modeling, Gaussian-process uncertainty, smoothing, and kernel feature learning."
  },
  {
    id: "chapter-7",
    description: "Examines sparse kernel machines based on maximum-margin and Bayesian principles. It develops separating hyperplanes, geometric margins, primal and dual SVM formulations, slack variables, soft margins, kernels, support vectors, KKT conditions, quadratic optimization, sequential optimization, relevance vector machines, automatic relevance determination, and probabilistic sparse prediction. The chapter contrasts discriminative sparse solutions with probabilistic sparse models.",
    themes: ["Maximum-margin learning", "Kernel SVMs", "Sparse representations", "Quadratic optimization", "Bayesian sparsity", "Probabilistic kernels"],
    topics: ["Hard-margin and soft-margin SVM", "Dual optimization", "Slack variables", "Support vectors", "Kernel SVM", "SMO and decomposition", "Relevance vectors", "ARD", "Sparse regression", "Predictive distributions"],
    mathematical_focus: "Constrained quadratic optimization, Lagrange multipliers, KKT conditions, complementary slackness, margins, kernels, sparse priors, and posterior inference.",
    applications: "Text and image classification, margin-based recognition, sparse regression, anomaly detection, and kernel-based scientific prediction."
  },
  {
    id: "chapter-8",
    description: "Introduces graphical models as a language for expressing joint distributions, conditional independence, factorization, and inference structure. It covers Bayesian networks, directed acyclic graphs, conditional independence, d-separation, Markov random fields, factor graphs, clique potentials, exact and approximate inference, variable elimination, sum-product and max-product message passing, junction trees, and loopy belief propagation.",
    themes: ["Graphical probability", "Conditional independence", "Directed and undirected models", "Factorization", "Exact inference", "Message passing"],
    topics: ["Bayesian networks", "Markov random fields", "Factor graphs", "D-separation", "Markov blankets", "Clique potentials", "Variable elimination", "Belief propagation", "Junction trees", "Loopy BP"],
    mathematical_focus: "Joint factorization, conditional probabilities, Markov properties, partition functions, factor messages, marginalization, maximization, and graph decomposition.",
    applications: "Causal and dependency modeling, diagnosis, image segmentation, sensor networks, structured prediction, and probabilistic expert systems."
  },
  {
    id: "chapter-9",
    description: "Develops mixture models and latent-variable learning, including K-means, Gaussian mixtures, latent responsibilities, maximum likelihood, expectation maximization, model initialization, convergence, and model selection. It explains latent variables, incomplete-data likelihood, lower bounds, the E-step and M-step, component parameters, singularities, and extensions to mixtures of experts and related conditional mixture models.",
    themes: ["Mixture models", "Latent variables", "EM algorithm", "Unsupervised learning", "Responsibilities", "Density estimation"],
    topics: ["K-means", "Gaussian mixtures", "EM", "Responsibilities", "Incomplete-data likelihood", "Free-energy lower bounds", "Component covariance", "Mixture complexity", "Mixtures of experts"],
    mathematical_focus: "Latent posterior responsibilities, Jensen or evidence lower bounds, complete-data likelihood, sufficient statistics, M-step updates, and covariance estimation.",
    applications: "Clustering, segmentation, density estimation, anomaly detection, customer grouping, missing-cluster structure, and generative modeling."
  },
  {
    id: "chapter-10",
    description: "Introduces approximate Bayesian inference for models where exact posterior computation is intractable. It covers variational inference, evidence lower bounds, mean-field factorization, coordinate and gradient optimization, variational mixture and linear-factor models, Kullback-Leibler divergence, local variational bounds, and expectation propagation. The chapter distinguishes approximation accuracy, tractability, convergence, and whether an approximation represents modes or the full posterior geometry.",
    themes: ["Approximate inference", "Variational methods", "Evidence bounds", "Factorized posteriors", "KL divergence", "Expectation propagation"],
    topics: ["Variational lower bound", "Mean-field approximation", "Coordinate ascent", "KL divergence", "Local bounds", "Variational mixtures", "Variational linear models", "Expectation propagation"],
    mathematical_focus: "KL divergence, log-evidence decomposition, variational free energy, factorized posteriors, moment matching, natural parameters, and iterative update equations.",
    applications: "Large Bayesian models, topic and latent-factor models, tractable posterior summaries, and scalable approximate inference."
  },
  {
    id: "chapter-11",
    description: "Covers stochastic methods for estimating expectations and sampling from distributions that cannot be normalized or handled analytically. It presents basic Monte Carlo, standard and adaptive rejection sampling, importance and self-normalized importance sampling, MCMC, Metropolis-Hastings, Gibbs sampling, mixing, detailed balance, burn-in, autocorrelation, and diagnostics. The chapter emphasizes proposal design, convergence, effective samples, and the difference among exact, approximate, and asymptotically valid sampling.",
    themes: ["Monte Carlo", "Proposal distributions", "Rejection sampling", "Importance sampling", "MCMC", "Sampling diagnostics"],
    topics: ["Sampling expectations", "Rejection sampling", "Adaptive rejection", "Importance weights", "Metropolis-Hastings", "Gibbs sampling", "Detailed balance", "Burn-in", "Mixing", "Autocorrelation"],
    mathematical_focus: "Target and proposal densities, importance weights, acceptance probabilities, stationary distributions, detailed balance, ergodicity, and Monte Carlo variance.",
    applications: "Bayesian inference, difficult integrals, posterior simulation, stochastic simulation, statistical physics, and uncertainty quantification."
  },
  {
    id: "chapter-12",
    description: "Studies continuous latent-variable models for dimensionality reduction and representation. It covers PCA, maximum variance and minimum error formulations, eigen-decomposition, explained variance, reconstruction, probabilistic PCA, factor analysis, independent component analysis, EM for latent Gaussian models, and relations among linear Gaussian latent-variable models.",
    themes: ["Dimensionality reduction", "Latent variables", "PCA", "Factor analysis", "Independent components", "Latent Gaussian models"],
    topics: ["Principal components", "Eigenvectors", "Explained variance", "Reconstruction", "Probabilistic PCA", "Factor analysis", "EM", "ICA", "Latent coordinates", "Noise models"],
    mathematical_focus: "Covariance eigendecomposition, orthogonal projections, singular values, Gaussian latent-variable marginals, posterior latent coordinates, and EM updates.",
    applications: "Visualization, compression, denoising, feature reduction, multivariate data exploration, blind source separation, and latent representations."
  },
  {
    id: "chapter-13",
    description: "Addresses probabilistic sequence models in which observations depend on evolving latent or observed states. It covers Markov models, hidden Markov models, state-transition and emission distributions, forward and backward algorithms, posterior smoothing, Viterbi decoding, linear-Gaussian state-space models, Kalman filtering and smoothing, and links to dynamic Bayesian networks.",
    themes: ["Sequential data", "Markov structure", "Hidden states", "Filtering", "Smoothing", "State-space models", "Dynamic inference"],
    topics: ["Markov chains", "Hidden Markov models", "Forward-backward", "Viterbi", "State transitions", "Emissions", "Kalman filter", "Kalman smoother", "Dynamic systems"],
    mathematical_focus: "Transition matrices, emission densities, forward and backward recurrences, dynamic programming, Gaussian conditioning, state prediction, and measurement updates.",
    applications: "Speech recognition, language and sequence tagging, tracking, control, finance, sensor fusion, and biological or time-series state estimation."
  },
  {
    id: "chapter-14",
    description: "Examines combining models to improve robustness, accuracy, sparsity, or interpretability. It covers Bayesian model averaging, committees, bootstrap and bagging ideas, boosting, conditional mixtures, decision trees and ensembles, consensus and weighted predictions, model selection, and uncertainty arising from both data and model choice.",
    themes: ["Model combination", "Bayesian averaging", "Ensemble learning", "Boosting", "Decision trees", "Uncertainty", "Conditional mixtures"],
    topics: ["Model averaging", "Committees", "Bayesian model probabilities", "Bagging", "Boosting", "AdaBoost", "Trees", "Mixtures of experts", "Stacking", "Ensemble uncertainty"],
    mathematical_focus: "Posterior model weights, additive error decomposition, weighted predictions, exponential loss, boosting updates, variance reduction, and conditional mixture distributions.",
    applications: "High-accuracy prediction, robust forecasting, ensemble systems, boosting for classification, expert-routing mixtures, and model-risk analysis."
  }
] AS row
MATCH (chapter:Chapter {id: row.id})
SET chapter.description = row.description,
    chapter.themes = row.themes,
    chapter.topics = row.topics,
    chapter.mathematical_focus = row.mathematical_focus,
    chapter.applications = row.applications;

UNWIND [
  {id:"chapter-1",overview:"Introduces the platform's learning approach and the chapter's main ideas: pattern recognition, data, model complexity, and generalization.",theory:"Read Bishop's foundational definitions and the polynomial/Gaussian-noise derivations that connect fitting to likelihood and error.",experiment:"Compare polynomial degrees and training/test behavior on a small dataset.",assessment:"Explain overfitting, underfitting, and how a validation choice changes model selection."},
  {id:"chapter-2",overview:"Introduces the distributions used to represent uncertainty and data-generating assumptions.",theory:"Study discrete distributions, Gaussian forms, likelihoods, priors, posteriors, and conjugacy.",experiment:"Explore Gaussian parameters or update Bernoulli/Beta and categorical distributions.",assessment:"Interpret parameters and perform a short MLE or Bayesian-update calculation."},
  {id:"chapter-3",overview:"Frames regression as fitting linear combinations of basis functions and uncertainty-aware models.",theory:"Follow least squares, regularization, Bayesian weights, and predictive distributions.",experiment:"Fit basis models and vary basis count or regularization strength.",assessment:"Derive or explain the normal equations, posterior, or predictive uncertainty."},
  {id:"chapter-4",overview:"Introduces classification decisions and probabilistic class predictions.",theory:"Compare discriminants, generative models, logistic/softmax models, and Bayesian treatment.",experiment:"Plot decision boundaries and compare classifiers or class probabilities.",assessment:"Explain posterior class probabilities, assumptions, and threshold effects."},
  {id:"chapter-5",overview:"Introduces neural networks as nonlinear composition of learned functions.",theory:"Trace units, forward propagation, backpropagation, error functions, Hessians, and regularization.",experiment:"Train a supported network and inspect loss, gradients/curvature, or density outputs.",assessment:"Derive one gradient and explain architecture, overfitting, or uncertainty."},
  {id:"chapter-6",overview:"Shows how kernels and Gaussian processes define nonlinear similarity and probabilistic prediction.",theory:"Study feature maps, dual representations, kernel validity, Gram matrices, and GP conditioning.",experiment:"Compare kernels or GP length/noise settings on synthetic or Melbourne data.",assessment:"Explain the kernel trick or interpret GP mean and variance."},
  {id:"chapter-7",overview:"Introduces sparse maximum-margin and Bayesian kernel machines.",theory:"Study margins, primal/dual SVMs, slack variables, KKT conditions, SVMs, and RVM sparsity.",experiment:"Change C/kernel and inspect margins, violations, support or relevance vectors.",assessment:"Explain margin, dual sparsity, or probabilistic versus support-vector predictions."},
  {id:"chapter-8",overview:"Introduces graphs as representations of probabilistic factorization and independence.",theory:"Compare directed and undirected models, factor graphs, d-separation, factorization, and message passing.",experiment:"Build a small graph and run exact or approximate inference.",assessment:"Derive factorization or explain conditional independence and evidence effects."},
  {id:"chapter-9",overview:"Frames clustering and density estimation as latent-component mixture problems.",theory:"Study responsibilities, mixture likelihood, EM, K-means, and component complexity.",experiment:"Fit mixtures and compare initializations or component counts.",assessment:"Perform responsibility or M-step reasoning and discuss local maxima."},
  {id:"chapter-10",overview:"Introduces approximate posterior inference when exact computation is impractical.",theory:"Study variational bounds, KL divergence, mean-field updates, and expectation propagation.",experiment:"Compare exact and approximate marginals or variational iterations.",assessment:"Derive an ELBO or explain factorization and uncertainty effects."},
  {id:"chapter-11",overview:"Introduces stochastic estimation and sampling for difficult distributions.",theory:"Study Monte Carlo, proposal/rejection/importance sampling, MCMC, detailed balance, and diagnostics.",experiment:"Compare sample sizes, proposals, acceptance, mixing, or autocorrelation.",assessment:"Explain estimator variance or one rejection/MCMC update."},
  {id:"chapter-12",overview:"Introduces continuous latent representations and dimensionality reduction.",theory:"Study PCA, covariance eigenstructure, PPCA, factor analysis, reconstruction, and latent posteriors.",experiment:"Project data and compare variance, reconstruction, or latent dimensions.",assessment:"Interpret components or derive/contrast PCA and probabilistic assumptions."},
  {id:"chapter-13",overview:"Frames sequential observations as evolving hidden or observed states.",theory:"Study Markov chains, HMMs, forward/backward/Viterbi, state-space models, and Kalman methods.",experiment:"Change transitions/emissions or process/noise values and inspect state sequences.",assessment:"Derive a forward, Viterbi, or filtering update and explain its meaning."},
  {id:"chapter-14",overview:"Introduces model combination and uncertainty across competing or complementary models.",theory:"Study averaging, committees, bagging, boosting, conditional mixtures, and model evidence.",experiment:"Compare individual and ensemble predictions or model weights.",assessment:"Explain ensemble benefits/limitations or Bayesian model averaging."}
] AS row
MATCH (chapter:Chapter {id: row.id})
SET chapter.overview_description = row.overview,
    chapter.theory_description = row.theory,
    chapter.experiment_description = row.experiment,
    chapter.assessment_description = row.assessment;

UNWIND [
  {
    id: "navigate-prml-platform",
    title: "Navigate the PRML platform",
    description: "Learn how the global navigation, chapter workspace, studios, repository guidance, and AI assistant fit together."
  },
  {
    id: "use-chapter-reading-workspace",
    title: "Use the chapter reading workspace",
    description: "Move through chapter overview, lessons, theory, experiments, and assessment in a topic-focused learning flow."
  },
  {
    id: "use-repository-guidance",
    title: "Use repository guidance",
    description: "Ask the global assistant to find chapters, topics, studios, capabilities, and prerequisites relevant to a learning or modeling goal."
  },
  {
    id: "use-ai-assistant",
    title: "Use the AI assistant",
    description: "Ask the Bishop tutor for chapter or concept explanations, derivations, assumptions, examples, and next-step guidance."
  },
  {
    id: "use-linear-model-studios",
    title: "Use the linear model studios",
    description: "Configure a regression or classification experiment, load data, train a model, inspect results, export it, and test it."
  },
  {
    id: "use-neural-network-studio",
    title: "Use the neural network studio",
    description: "Configure neural-network data and architecture, train and inspect learning behavior, export a model, and test predictions."
  },
  {
    id: "use-graphical-model-studio",
    title: "Use the graphical model studio",
    description: "Choose a graphical representation, define variables and structure, learn or import probabilities, run inference, and interpret results cautiously."
  },
  {
    id: "complete-prml-user-journey",
    title: "Complete an end-to-end PRML user journey",
    description: "Combine reading, repository guidance, AI explanation, practical studio work, saved-model testing, and reflection."
  },
  {
    id: "test-linear-model",
    title: "Test a saved linear model",
    description: "Select an exported linear model, inspect its saved inputs and targets, use held-out rows or enter values, then predict or evaluate."
  },
  {
    id: "test-neural-network",
    title: "Test a saved neural network",
    description: "Select an exported neural-network artifact, load held-out test data or enter inputs, predict, compare an answer, and evaluate the test set."
  },
  {
    id: "test-graphical-model",
    title: "Test a saved graphical model",
    description: "Select an exported graphical model, choose a query variable and evidence, run supported inference, and interpret the posterior marginal."
  }
] AS row
MERGE (goal:Goal {id: row.id})
SET goal.title = row.title,
    goal.description = row.description;

UNWIND [
  {
    id: "navigate-prml-platform:1",
    goalId: "navigate-prml-platform",
    order: 1,
    title: "Start from the global navigation",
    page: "Global PRML App",
    route: "/",
    instructions: "Use the left menu for chapters and major studios. Use the global assistant icon for repository-wide guidance and the tutor icon for AI help."
  },
  {
    id: "navigate-prml-platform:2",
    goalId: "navigate-prml-platform",
    order: 2,
    title: "Choose a learning or modeling destination",
    page: "Global PRML App",
    route: "/learn",
    instructions: "Choose a chapter for structured study or a studio for practical data/model work. Use guidance if you are unsure which destination matches your goal."
  },
  {
    id: "navigate-prml-platform:3",
    goalId: "navigate-prml-platform",
    order: 3,
    title: "Move between explanation and practice",
    page: "Chapter Workspace",
    route: "/chapters/1",
    instructions: "Read theory and key ideas, open a relevant topic or lesson, run an available experiment, then return to assessment or the tutor."
  },
  {
    id: "use-chapter-reading-workspace:1",
    goalId: "use-chapter-reading-workspace",
    order: 1,
    title: "Open a chapter",
    page: "Chapter Workspace",
    route: "/chapters/1",
    instructions: "Select a chapter from the roadmap or left navigation. Review its description, themes, topics, prerequisites, and objectives."
  },
  {
    id: "use-chapter-reading-workspace:2",
    goalId: "use-chapter-reading-workspace",
    order: 2,
    title: "Explore its topics",
    page: "Chapter Lessons",
    route: "/chapters/1/topics/ch1-polynomial-curve-fitting",
    instructions: "Open a topic to read its overview, key ideas, misconceptions, examples, and related concepts. Topic routes are available for each seeded chapter topic."
  },
  {
    id: "use-chapter-reading-workspace:3",
    goalId: "use-chapter-reading-workspace",
    order: 3,
    title: "Use the learning tabs",
    page: "Chapter Workspace",
    route: "/chapters/1",
    instructions: "Use Theory for explanations and equations, Experiments for suggested investigations, Lessons for the learning sequence, and Assessment for knowledge checks."
  },
  {
    id: "use-repository-guidance:1",
    goalId: "use-repository-guidance",
    order: 1,
    title: "Open repository guidance",
    page: "Repository Intelligence",
    route: "/",
    instructions: "Open the global assistant panel from the Hub icon. It uses the current page as context."
  },
  {
    id: "use-repository-guidance:2",
    goalId: "use-repository-guidance",
    order: 2,
    title: "Describe a learning or modeling goal",
    page: "Repository Intelligence",
    route: "/",
    instructions: "Enter a specific request, such as support vector machines, Gaussian process regression, or train a classifier. Guidance should identify a relevant topic or capability."
  },
  {
    id: "use-repository-guidance:3",
    goalId: "use-repository-guidance",
    order: 3,
    title: "Review required inputs",
    page: "Repository Intelligence",
    route: "/",
    instructions: "Use the displayed required-input summary before opening a route. For learning topics this may be only a question or optional experiment parameters; for studios it will include data/model choices."
  },
  {
    id: "use-repository-guidance:4",
    goalId: "use-repository-guidance",
    order: 4,
    title: "Open or continue a matched route",
    page: "Repository Intelligence",
    route: "/",
    instructions: "Open the suggested chapter topic or studio, then remain in that workspace and refine the request if the match is too broad."
  },
  {
    id: "use-ai-assistant:1",
    goalId: "use-ai-assistant",
    order: 1,
    title: "Open the Bishop tutor",
    page: "Global Assistant",
    route: "/",
    instructions: "Open the Tutor mode in the shared assistant panel. If Gemini is not configured, the app will return a configuration or tutor-service error."
  },
  {
    id: "use-ai-assistant:2",
    goalId: "use-ai-assistant",
    order: 2,
    title: "Provide chapter or concept context",
    page: "Global Assistant",
    route: "/",
    instructions: "Ask from a chapter/topic or studio page so the tutor receives page and concept context. Include the formula, assumption, or result you want explained."
  },
  {
    id: "use-ai-assistant:3",
    goalId: "use-ai-assistant",
    order: 3,
    title: "Request focused help",
    page: "Global Assistant",
    route: "/",
    instructions: "Ask for an intuitive explanation, Bishop-style derivation, assumptions, a worked example, misconceptions, or the next suggested topic."
  },
  {
    id: "use-linear-model-studios:1",
    goalId: "use-linear-model-studios",
    order: 1,
    title: "Choose a model task",
    page: "Linear Models",
    route: "/linear-models",
    instructions: "Choose regression or classification. The required target type differs: continuous targets suit regression; labels or binned labels suit classification."
  },
  {
    id: "use-linear-model-studios:2",
    goalId: "use-linear-model-studios",
    order: 2,
    title: "Configure and load data",
    page: "Linear Model Studio",
    route: "/linear-models/regression",
    instructions: "Select numeric input features, a target, train-row policy, solver, and model options, then load the dataset."
  },
  {
    id: "use-linear-model-studios:3",
    goalId: "use-linear-model-studios",
    order: 3,
    title: "Train and interpret",
    page: "Linear Model Studio",
    route: "/linear-models/regression",
    instructions: "Train the model and review predictions and metrics. Separate data leakage, overfitting, and preprocessing limitations in your interpretation."
  },
  {
    id: "use-linear-model-studios:4",
    goalId: "use-linear-model-studios",
    order: 4,
    title: "Export and test",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Export a trained model and open the tester to choose it, select or provide test input, run prediction, and inspect available evaluation."
  },
  {
    id: "use-neural-network-studio:1",
    goalId: "use-neural-network-studio",
    order: 1,
    title: "Configure data and task",
    page: "Neural Network Studio",
    route: "/neural-network",
    instructions: "Select features and target columns, identify task type, and choose train/validation/test rows or available dataset options."
  },
  {
    id: "use-neural-network-studio:2",
    goalId: "use-neural-network-studio",
    order: 2,
    title: "Configure architecture and train",
    page: "Neural Network Studio",
    route: "/neural-network",
    instructions: "Set hidden units/layers, activations, epochs, learning rate, and other supported options before starting training."
  },
  {
    id: "use-neural-network-studio:3",
    goalId: "use-neural-network-studio",
    order: 3,
    title: "Inspect and test",
    page: "Neural Network Studio",
    route: "/neural-network",
    instructions: "Review loss/validation behavior and uncertainty or Hessian features when supported. Export and test a saved model separately."
  },
  {
    id: "use-graphical-model-studio:1",
    goalId: "use-graphical-model-studio",
    order: 1,
    title: "Choose a graphical representation",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Choose Bayesian network, Markov random field, or factor graph according to the dependency assumptions you want to represent."
  },
  {
    id: "use-graphical-model-studio:2",
    goalId: "use-graphical-model-studio",
    order: 2,
    title: "Define variables and structure",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Add variables and states, then add directed or represented edges. Seed knowledge describes concepts; retail observations are the available route for learning CPTs where supported."
  },
  {
    id: "use-graphical-model-studio:3",
    goalId: "use-graphical-model-studio",
    order: 3,
    title: "Learn, import, or configure probabilities",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Use built-in learning/data tools where available or import a validated external-agent model. Confirm variables, states, factors, and normalization."
  },
  {
    id: "use-graphical-model-studio:4",
    goalId: "use-graphical-model-studio",
    order: 4,
    title: "Run inference and interpret",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Set a query and evidence, run inference, and interpret results as statistical associations unless a causal interpretation is justified."
  },
  {
    id: "complete-prml-user-journey:1",
    goalId: "complete-prml-user-journey",
    order: 1,
    title: "Frame the question",
    page: "Repository Intelligence",
    route: "/",
    instructions: "State whether the goal is learning, explanation, comparison, prediction, inference, or model testing."
  },
  {
    id: "complete-prml-user-journey:2",
    goalId: "complete-prml-user-journey",
    order: 2,
    title: "Find relevant knowledge",
    page: "Chapter Workspace",
    route: "/chapters/1",
    instructions: "Use repository guidance or the chapter/topic workspace to identify prerequisites, concepts, topics, equations, and related material."
  },
  {
    id: "complete-prml-user-journey:3",
    goalId: "complete-prml-user-journey",
    order: 3,
    title: "Ask for clarification",
    page: "Global Assistant",
    route: "/",
    instructions: "Use the AI assistant to explain notation or assumptions and identify what information or data is required."
  },
  {
    id: "complete-prml-user-journey:4",
    goalId: "complete-prml-user-journey",
    order: 4,
    title: "Perform practical work",
    page: "Appropriate PRML Studio",
    route: "/linear-models",
    instructions: "Open the matched studio, prepare valid inputs, run the supported workflow, and inspect outputs rather than treating every result as a final causal answer."
  },
  {
    id: "complete-prml-user-journey:5",
    goalId: "complete-prml-user-journey",
    order: 5,
    title: "Reflect and continue",
    page: "Chapter Workspace",
    route: "/chapters/1",
    instructions: "Complete assessment/reflection, record limitations, revisit prerequisites or related topics, and save/export only supported artifacts."
  }
] AS row
MERGE (step:GuideStep {id: row.id})
SET step.order = row.order,
    step.title = row.title,
    step.instructions = row.instructions
WITH row, step
MATCH (goal:Goal {id: row.goalId})
MERGE (goal)-[:HAS_STEP {order: row.order}]->(step)
MERGE (page:AppPage {route: row.route})
SET page.name = row.page
MERGE (step)-[:OPENS]->(page);

UNWIND [
  {
    id: "test-linear-model:1",
    goalId: "test-linear-model",
    order: 1,
    title: "Train or export a model",
    page: "Linear Models",
    route: "/linear-models",
    instructions: "Open a regression or classification studio. Configure and train a model, then export it; otherwise the tester will show no saved models."
  },
  {
    id: "test-linear-model:2",
    goalId: "test-linear-model",
    order: 2,
    title: "Select the saved model",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Choose one saved artifact. Read the displayed feature names, target names, model type, and polynomial degree because they define the accepted inputs."
  },
  {
    id: "test-linear-model:3",
    goalId: "test-linear-model",
    order: 3,
    title: "Choose an example or enter inputs",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Select a held-out row to populate exact saved features and show known targets, or enter manual values. Match units/ranges and target type to the training data."
  },
  {
    id: "test-linear-model:4",
    goalId: "test-linear-model",
    order: 4,
    title: "Predict or evaluate",
    page: "Linear Model Tester",
    route: "/linear-models/test",
    instructions: "Use Predict for one example or Evaluate held-out set for aggregate metrics. For classification, set a threshold only if the saved model supports probability/threshold interpretation."
  },
  {
    id: "test-neural-network:1",
    goalId: "test-neural-network",
    order: 1,
    title: "Export a trained network",
    page: "Neural Network Studio",
    route: "/neural-network",
    instructions: "Train and export a supported neural-network artifact. The tester cannot evaluate an unsaved or unavailable model."
  },
  {
    id: "test-neural-network:2",
    goalId: "test-neural-network",
    order: 2,
    title: "Select the saved artifact",
    page: "Neural Network Tester",
    route: "/neural-network/test",
    instructions: "Choose the artifact and inspect its task type, architecture, input features, targets, and number of held-out test examples."
  },
  {
    id: "test-neural-network:3",
    goalId: "test-neural-network",
    order: 3,
    title: "Load a held-out row or enter values",
    page: "Neural Network Tester",
    route: "/neural-network/test",
    instructions: "Loading a held-out row fills all saved input fields and shows actual targets. Manual values should use the artifact's feature order and preprocessing assumptions."
  },
  {
    id: "test-neural-network:4",
    goalId: "test-neural-network",
    order: 4,
    title: "Predict and evaluate",
    page: "Neural Network Tester",
    route: "/neural-network/test",
    instructions: "Run Predict for an example and compare a regression prediction with the held-out answer when available. Use Evaluate test set for aggregate held-out performance."
  },
  {
    id: "test-graphical-model:1",
    goalId: "test-graphical-model",
    order: 1,
    title: "Export or save a graphical model",
    page: "Graphical Models Studio",
    route: "/graphical-models",
    instructions: "Create, learn, or import a supported graphical model and save/export it before opening the tester."
  },
  {
    id: "test-graphical-model:2",
    goalId: "test-graphical-model",
    order: 2,
    title: "Select the saved model",
    page: "Graphical Model Tester",
    route: "/graphical-models/test",
    instructions: "Choose the saved model and inspect its variables and states. State names must match evidence/query selections."
  },
  {
    id: "test-graphical-model:3",
    goalId: "test-graphical-model",
    order: 3,
    title: "Choose query and evidence",
    page: "Graphical Model Tester",
    route: "/graphical-models/test",
    instructions: "Select one query variable and optional states for evidence variables. Leave an evidence variable unobserved if no value is known."
  },
  {
    id: "test-graphical-model:4",
    goalId: "test-graphical-model",
    order: 4,
    title: "Run inference and interpret",
    page: "Graphical Model Tester",
    route: "/graphical-models/test",
    instructions: "Run exact or supported approximate inference. Interpret the posterior marginal as model-based statistical inference, not proven causality."
  }
] AS row
MERGE (step:GuideStep {id: row.id})
SET step.order = row.order,
    step.title = row.title,
    step.instructions = row.instructions
WITH row, step
MATCH (goal:Goal {id: row.goalId})
MERGE (goal)-[:HAS_STEP {order: row.order}]->(step)
MERGE (page:AppPage {route: row.route})
SET page.name = row.page
MERGE (step)-[:OPENS]->(page);
