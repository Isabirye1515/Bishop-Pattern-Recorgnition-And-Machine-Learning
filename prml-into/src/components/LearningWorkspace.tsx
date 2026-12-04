import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Slider,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Equation from "./Equation";
import TutorChat from "./TutorChat";

const CHAPTERS = [
  ["1", "Introduction"], ["2", "Probability Distributions"],
  ["3", "Linear Models for Regression"], ["4", "Linear Models for Classification"],
  ["5", "Neural Networks"], ["6", "Kernel Methods"],
  ["7", "Sparse Kernel Machines"], ["8", "Graphical Models"],
  ["9", "Mixture Models and EM"], ["10", "Approximate Inference"],
  ["11", "Sampling Methods"], ["12", "Continuous Latent Variables"],
  ["13", "Sequential Data"], ["14", "Combining Models"],
] as const;

const gaussPdf = (x: number, mu: number, sigma2: number) =>
  (1 / Math.sqrt(2 * Math.PI * sigma2)) *
  Math.exp(-((x - mu) ** 2) / (2 * sigma2));

export default function LearningWorkspace() {
  const [chapter, setChapter] = useState("2");
  const [mode, setMode] = useState(0);
  const [mu, setMu] = useState(0);
  const [sigma2, setSigma2] = useState(1);
  const [deriveStep, setDeriveStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [tutorOpen, setTutorOpen] = useState(false);
  const [completed, setCompleted] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("prml-completed") ?? "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("prml-completed", JSON.stringify(completed));
  }, [completed]);

  const chartData = useMemo(
    () =>
      Array.from({ length: 161 }, (_, index) => {
        const x = -8 + index * 0.1;
        return { x: Number(x.toFixed(1)), density: gaussPdf(x, mu, sigma2) };
      }),
    [mu, sigma2],
  );

  const progress = Math.round((completed.length / 14) * 100);

  const markComplete = () => {
    setCompleted((current) =>
      current.includes(chapter) ? current : [...current, chapter],
    );
  };

  const evaluateAnswer = () => {
    const normalized = answer.toLowerCase();
    if (normalized.includes("mean") && normalized.includes("variance")) {
      setFeedback(
        "Excellent. In the univariate Gaussian, $\\mu$ is the mean and $\\sigma^2$ is the variance.",
      );
    } else if (normalized.includes("mean") || normalized.includes("variance")) {
      setFeedback(
        "You're close. State both quantities: $\\mu$ is the mean and $\\sigma^2$ is the variance.",
      );
    } else {
      setFeedback(
        "Good attempt. Revisit the Gaussian density and identify its location and spread parameters.",
      );
    }
  };

  const derivation = [
    {
      expression: "p(\\mathbf{x}\\mid\\boldsymbol{\\theta})=\\prod_{n=1}^{N}p(x_n\\mid\\boldsymbol{\\theta})",
      operation: "Write the likelihood for independent observations.",
      why: "Bishop models a dataset as a collection of independent observations.",
    },
    {
      expression: "\\ln p(\\mathbf{x}\\mid\\boldsymbol{\\theta})=\\sum_{n=1}^{N}\\ln p(x_n\\mid\\boldsymbol{\\theta})",
      operation: "Take the natural logarithm.",
      why: "The logarithm converts a product into a sum while preserving the maximizing parameter value.",
    },
    {
      expression: "\\frac{\\partial}{\\partial\\mu}\\ln p(\\mathbf{x}\\mid\\mu,\\sigma^2)=0",
      operation: "Set the derivative with respect to the mean to zero.",
      why: "A stationary point of the log likelihood is a candidate maximum.",
    },
    {
      expression: "\\mu_{\\mathrm{ML}}=\\frac{1}{N}\\sum_{n=1}^{N}x_n",
      operation: "Solve for $\\mu$.",
      why: "The maximum likelihood mean is the sample mean.",
    },
  ];

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f6f8fc", pt: 10, pb: 5 }}>
      <Box sx={{ maxWidth: 1380, mx: "auto", px: { xs: 2, md: 3 } }}>
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { md: "center" },
            gap: 2,
            mb: 3,
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="h4" sx={{ fontWeight: 800 }} gutterBottom>
              PRML Learning Studio
            </Typography>
            <Typography color="text.secondary">
              Bishop's concepts, equations, and visual experiments in one guided workspace.
            </Typography>
          </Box>
          <Box sx={{ minWidth: 260 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>Chapter progress</Typography>
              <Typography variant="caption">{progress}%</Typography>
            </Box>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4 }} />
          </Box>
          <Button variant="contained" onClick={() => setTutorOpen(true)}>
            Ask Bishop Tutor
          </Button>
        </Box>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "hidden" }}>
              <Box sx={{ p: 2, bgcolor: "primary.main", color: "white" }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Chapters</Typography>
              </Box>
              {CHAPTERS.map(([number, name]) => (
                <Button
                  key={number}
                  fullWidth
                  color="inherit"
                  onClick={() => setChapter(number)}
                  sx={{
                    justifyContent: "flex-start",
                    px: 2,
                    py: 1.25,
                    borderRadius: 0,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    bgcolor: chapter === number ? "action.selected" : "transparent",
                  }}
                >
                  <Chip
                    size="small"
                    label={number}
                    color={completed.includes(number) ? "success" : "default"}
                    sx={{ mr: 1.5 }}
                  />
                  <Typography variant="body2" align="left">{name}</Typography>
                </Button>
              ))}
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 9 }}>
            <Paper variant="outlined" sx={{ borderRadius: 3, minHeight: 650 }}>
              <Tabs
                value={mode}
                onChange={(_, value) => setMode(value)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ px: 1, borderBottom: "1px solid", borderColor: "divider" }}
              >
                {["Learn", "Explore", "Derive", "Practice", "Test", "Revision"].map((label) => (
                  <Tab key={label} label={label} />
                ))}
              </Tabs>

              <Box sx={{ p: { xs: 2, md: 3 } }}>
                {mode === 0 && (
                  <>
                    <Chip label={`Chapter ${chapter}`} color="primary" variant="outlined" sx={{ mb: 2 }} />
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>
                      Gaussian Distribution
                    </Typography>
                    <Alert severity="info" sx={{ mb: 2 }}>
                      <strong>Intuitive summary:</strong> The Gaussian describes a symmetric spread of
                      values around a central mean. The mean locates it; the variance describes spread.
                    </Alert>
                    <Typography variant="h6" sx={{ mt: 2 }}>Bishop's Formal Definition</Typography>
                    <Typography color="text.secondary" sx={{ mb: 1 }}>
                      Chapter 2, Section 2.3 introduces the Gaussian for univariate and multivariate variables.
                    </Typography>
                    <Equation latex="\mathcal{N}(x\mid\mu,\sigma^2)=\frac{1}{(2\pi\sigma^2)^{1/2}}\exp\left\{-\frac{(x-\mu)^2}{2\sigma^2}\right\}" block />
                    <Typography variant="body1" sx={{ mt: 2 }}>
                      {"x is the observed variable, \u03bc is the mean, and \u03c3\u00b2 is the variance. "}
                      Maximizing or integrating this density depends on whether Bishop is considering
                      likelihood estimation or probabilistic prediction.
                    </Typography>
                    <Divider sx={{ my: 3 }} />
                    <Typography variant="h6">Key Takeaways</Typography>
                    <Box component="ul" sx={{ pl: 2 }}>
                      <Typography component="li">{"The mean \u03bc controls location."}</Typography>
                      <Typography component="li">{"The variance \u03c3\u00b2 controls spread."}</Typography>
                      <Typography component="li">{"The multivariate Gaussian uses covariance matrix \u03a3."}</Typography>
                    </Box>
                  </>
                )}

                {mode === 1 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>
                      Equation Explorer
                    </Typography>
                    <Equation latex="\mathcal{N}(x\mid\mu,\sigma^2)" block />
                    <Grid container spacing={3}>
                      <Grid size={{ xs: 12, md: 4 }}>
                        <Card variant="outlined">
                          <CardContent>
                            <Typography gutterBottom>{"Mean \u03bc"}</Typography>
                            <Slider min={-3} max={3} step={0.1} value={mu} onChange={(_, value) => setMu(value as number)} />
                            <Typography gutterBottom sx={{ mt: 2 }}>{"Variance \u03c3\u00b2"}</Typography>
                            <Slider min={0.2} max={4} step={0.1} value={sigma2} onChange={(_, value) => setSigma2(value as number)} />
                            <Divider sx={{ my: 2 }} />
                            <Typography variant="body2"><strong>{"\u03bc:"}</strong> {mu.toFixed(1)}</Typography>
                            <Typography variant="body2"><strong>{"\u03c3\u00b2:"}</strong> {sigma2.toFixed(1)}</Typography>
                          </CardContent>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 12, md: 8 }}>
                        <Paper variant="outlined" sx={{ p: 1, height: 390 }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="x" type="number" domain={[-8, 8]} />
                              <YAxis />
                              <Tooltip />
                              <Legend />
                              <Line type="monotone" dataKey="density" name="Gaussian density" stroke="#1976d2" dot={false} strokeWidth={3} />
                            </LineChart>
                          </ResponsiveContainer>
                        </Paper>
                      </Grid>
                    </Grid>
                  </>
                )}

                {mode === 2 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>
                      Maximum-Likelihood Derivation
                    </Typography>
                    <Box sx={{ display: "flex", gap: 1, mb: 3, flexWrap: "wrap" }}>
                      {derivation.map((_, index) => (
                        <Chip
                          key={index}
                          label={`Step ${index + 1}`}
                          color={deriveStep === index ? "primary" : "default"}
                          onClick={() => setDeriveStep(index)}
                        />
                      ))}
                    </Box>
                    <Card variant="outlined" sx={{ p: 2 }}>
                      <Typography variant="overline">Current expression</Typography>
                      <Equation latex={derivation[deriveStep].expression} block />
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Operation</Typography>
                      <Typography sx={{ mb: 1 }}>{derivation[deriveStep].operation}</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Why it is valid</Typography>
                      <Typography>{derivation[deriveStep].why}</Typography>
                    </Card>
                    <Box sx={{ display: "flex", justifyContent: "space-between", mt: 2 }}>
                      <Button disabled={deriveStep === 0} onClick={() => setDeriveStep((value) => value - 1)}>
                        Previous
                      </Button>
                      <Button variant="contained" disabled={deriveStep === derivation.length - 1} onClick={() => setDeriveStep((value) => value + 1)}>
                        Next step
                      </Button>
                    </Box>
                  </>
                )}

                {mode === 3 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Practice</Typography>
                    <Alert severity="warning" sx={{ mb: 2 }}>
                      Attempt this before revealing the solution.
                    </Alert>
                    <Typography gutterBottom>
                      {"Given observations x\u2081,...,x\u2099, write the maximum-likelihood estimate "}
                      {"of the Gaussian mean \u03bc."}
                    </Typography>
                    <Equation latex="\mu_{\mathrm{ML}} = ?" block />
                    <TextField
                      fullWidth
                      multiline
                      minRows={3}
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      placeholder="Type the equation and explain its meaning."
                    />
                    <Button variant="contained" sx={{ mt: 2 }} onClick={evaluateAnswer}>
                      Check reasoning
                    </Button>
                    {feedback && <Alert sx={{ mt: 2 }} severity={feedback.startsWith("Excellent") ? "success" : "info"}>{feedback}</Alert>}
                  </>
                )}

                {mode === 4 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Test My Understanding</Typography>
                    <Typography gutterBottom>
                      {"In the univariate Gaussian density, identify \u03bc and \u03c3\u00b2, then explain "}
                      {"the role of each symbol."}
                    </Typography>
                    <TextField
                      fullWidth
                      multiline
                      minRows={4}
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                    />
                    <Button variant="contained" sx={{ mt: 2 }} onClick={evaluateAnswer}>
                      Submit answer
                    </Button>
                    {feedback && <Alert sx={{ mt: 2 }} severity="success">{feedback}</Alert>}
                  </>
                )}

                {mode === 5 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Revision Summary</Typography>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Card variant="outlined" sx={{ height: "100%" }}>
                          <CardContent>
                            <Typography variant="h6">Gaussian</Typography>
                            <Equation latex="\mathcal{N}(x\mid\mu,\sigma^2)" block />
                            <Typography>{"\u03bc: mean (location)"}</Typography>
                            <Typography>{"\u03c3\u00b2: variance (spread)"}</Typography>
                          </CardContent>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Card variant="outlined" sx={{ height: "100%" }}>
                          <CardContent>
                            <Typography variant="h6">Maximum likelihood</Typography>
                            <Equation latex="\boldsymbol{\theta}_{\mathrm{ML}}=\arg\max_{\boldsymbol{\theta}}p(\mathbf{x}\mid\boldsymbol{\theta})" block />
                            <Typography>Prefer the log likelihood for sums and differentiation.</Typography>
                          </CardContent>
                        </Card>
                      </Grid>
                    </Grid>
                  </>
                )}

                <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 4 }}>
                  <Button variant="outlined" onClick={markComplete}>
                    {completed.includes(chapter) ? "Chapter completed" : "Mark chapter complete"}
                  </Button>
                </Box>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <TutorChat open={tutorOpen} onClose={() => setTutorOpen(false)} concept="gaussian" />
    </Box>
  );
}
