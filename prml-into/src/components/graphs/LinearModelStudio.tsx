import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ModelType = "regression" | "classification";
type ClassificationKind = "binary" | "multiclass";
interface DatasetOptions {
  features: string[];
  targets: string[];
  default_features: string[];
  default_targets: string[];
  total_rows: number;
  max_train_rows: number;
}
interface TrainResult {
  model_type: ModelType;
  feature_names: string[];
  target_names: string[];
  training_rows: number;
  validation_rows: number;
  test_rows: number;
  training_loss: number[];
  validation_loss: number[];
  metrics: Record<string, Record<string, unknown>>;
  predictions: number[][];
  actual: number[][];
  predictive_mean: number[][];
  predictive_std: number[][] | null;
  weights: number[][];
  classification_classes: string[];
  classification_samples: Array<{
    x: number;
    y: number;
    actual: string;
    predicted: string;
  }>;
  decision_grid: Array<{
    x: number;
    y: number;
    class_index: number;
    probability: number;
  }>;
  shapes: Record<string, number[]>;
}

async function postJson<T>(url: string, value: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body as T;
}

function makeSyntheticData(
  modelType: ModelType,
  classKind: ClassificationKind,
  inputCount: number,
  targetCount: number,
) {
  const count = 180;
  const inputs = Array.from({ length: count }, (_, n) =>
    Array.from({ length: inputCount }, (_, j) =>
      Math.sin((n + 1) * (j + 1) * 0.19) + Math.cos((n + 3) * (j + 2) * 0.07),
    ),
  );
  if (modelType === "classification") {
    const targets = inputs.map((row, i) => {
      if (classKind === "binary") {
        return Number(row[0] + (row[1] ?? 0) * 0.6 + Math.sin(i) * 0.15 > 0);
      }
      const score = row[0] + (row[1] ?? 0) * 0.4;
      return Math.abs(Math.round(score + Math.sin(i * 0.37))) % 3;
    });
    return { inputs, targets, feature_names: inputs[0].map((_, i) => `x${i + 1}`), target_names: ["class"] };
  }
  const targets = inputs.map((row, i) =>
    Array.from({ length: targetCount }, (_, j) =>
      row.reduce((sum, value, k) => sum + value * (k + j + 1) * 0.35, 0) + Math.sin(i * 0.09 + j),
    ),
  );
  return {
    inputs,
    targets,
    feature_names: inputs[0].map((_, i) => `x${i + 1}`),
    target_names: targets[0].map((_, i) => `target_${i + 1}`),
  };
}

export default function LinearModelStudio() {
  const { workflow } = useParams();
  const modelType: ModelType = workflow === "classification" ? "classification" : "regression";
  const [options, setOptions] = useState<DatasetOptions | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [targets, setTargets] = useState<string[]>([]);
  const [source, setSource] = useState<"melbourne" | "synthetic">("melbourne");
  const [trainRows, setTrainRows] = useState(0);
  const [maxTrainRows, setMaxTrainRows] = useState(0);
  const [classKind, setClassKind] = useState<ClassificationKind>("binary");
  const [targetBins, setTargetBins] = useState(2);
  const [syntheticInputs, setSyntheticInputs] = useState(2);
  const [syntheticTargets, setSyntheticTargets] = useState(1);
  const [degree, setDegree] = useState(1);
  const [solver, setSolver] = useState("least_squares");
  const [optimizer, setOptimizer] = useState("batch");
  const [bayesian, setBayesian] = useState(false);
  const [noisePrecision, setNoisePrecision] = useState("");
  const [learningRate, setLearningRate] = useState(0.03);
  const [epochs, setEpochs] = useState(300);
  const [ridge, setRidge] = useState(0);
  const [showMath, setShowMath] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrainResult | null>(null);
  const [modelId, setModelId] = useState("");
  const [trace, setTrace] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/linear-models/features")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load dataset columns.");
        return body as DatasetOptions;
      })
      .then((data) => {
        if (!active) return;
        setOptions(data);
        setFeatures(data.default_features);
        setTargets(data.default_targets);
        setTrainRows(Math.max(1, Math.floor(data.max_train_rows * 0.7)));
        setMaxTrainRows(data.max_train_rows);
      })
      .catch((caught: unknown) =>
        active && setError(caught instanceof Error ? caught.message : "Could not load columns."),
      );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!options || source !== "melbourne" || targets.length === 0) return;
    let active = true;
    const params = new URLSearchParams();
    targets.forEach((target) => params.append("targets", target));
    fetch(`/api/linear-models/features?${params.toString()}`)
      .then((response) => response.json())
      .then((data: DatasetOptions) => {
        if (!active) return;
        setMaxTrainRows(data.max_train_rows);
        setTrainRows((value) => Math.min(
          value || Math.floor(data.max_train_rows * 0.7),
          data.max_train_rows,
        ));
      })
      .catch((caught: unknown) =>
        active && setError(caught instanceof Error ? caught.message : "Could not inspect rows."),
      );
    return () => {
      active = false;
    };
  }, [options, source, targets]);

  const featureWidth = source === "melbourne" ? features.length : syntheticInputs;
  const targetWidth = modelType === "classification" ? 1 : (
    source === "melbourne" ? targets.length : syntheticTargets
  );
  const canTrain = source === "synthetic" || (
    features.length > 0 && targets.length > 0 && trainRows >= 1 &&
    trainRows <= maxTrainRows
  );
  const lossPlot = useMemo(
    () => (result?.training_loss ?? []).map((training, i) => ({
      epoch: i + 1,
      training,
      validation: result?.validation_loss[i] ?? 0,
    })),
    [result],
  );

  const train = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setTrace(null);
    try {
      const config = await postJson("/api/linear-models/configure", {
        model_type: modelType,
        polynomial_degree: degree,
        solver,
        optimizer,
        learning_rate: learningRate,
        epochs,
        ridge,
        bayesian: modelType === "regression" && bayesian,
        noise_precision: noisePrecision === "" ? null : Number(noisePrecision),
        seed: 42,
      });
      void config;
      if (source === "melbourne") {
        await postJson("/api/linear-models/dataset/from-csv", {
          features,
          targets,
          train_rows: trainRows,
          target_bins: targetBins,
          binning: "quantile",
          seed: 42,
        });
      } else {
        await postJson("/api/linear-models/dataset", {
          ...makeSyntheticData(modelType, classKind, featureWidth, targetWidth),
          source: "synthetic",
          train_rows: trainRows,
          seed: 42,
        });
      }
      const trained = await postJson<TrainResult>("/api/linear-models/train", {});
      setResult(trained);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Training failed.");
    } finally {
      setLoading(false);
    }
  };

  const traceStep = async () => {
    setLoading(true);
    try {
      setTrace(await postJson("/api/linear-models/step-trace", { sample_index: 0 }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create trace.");
    } finally {
      setLoading(false);
    }
  };

  const exportModel = async () => {
    try {
      const exported = await postJson<{ model_id: string }>("/api/linear-models/export", {});
      setModelId(exported.model_id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Export failed.");
    }
  };

  return (
    <Box sx={{ p: 3, pt: 10, maxWidth: 1400, mx: "auto" }}>
      <Typography variant="h4" gutterBottom>
        {modelType === "regression" ? "Linear Regression" : "Linear Classification"} Studio
      </Typography>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button component={Link} to="/linear-models">All linear models</Button>
        <Button component={Link} to="/linear-models/test">Test saved models</Button>
        <FormControlLabel
          control={<Switch checked={showMath} onChange={(event) => setShowMath(event.target.checked)} />}
          label="Show PRML Math"
        />
      </Stack>
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography>Learning stages and mathematical idea</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2}>
            {(modelType === "regression"
              ? [
                  ["1 · Regression problem", "Predict continuous target values from selected input measurements."],
                  ["2 · Linear model", "ŷ = XW + b. Each output is a weighted sum of the selected features."],
                  ["3 · Basis functions", "Polynomial degree expands each centered/scaled feature into powers."],
                  ["4 · Likelihood and loss", "Gaussian noise makes least squares equivalent to maximum likelihood."],
                  ["5 · Optimization", "Compare a stable least-squares solution with gradient-based updates."],
                  ["6 · Bayesian and evaluation", "The Gaussian posterior gives predictive means and uncertainty."],
                ]
              : [
                  ["1 · Classification", "Map feature vectors to discrete classes."],
                  ["2 · Decision boundary", "A(x) = wᵀx + b separates regions of feature space."],
                  ["3 · Logistic probabilities", "The sigmoid or softmax maps scores to probabilities."],
                  ["4 · Maximum likelihood", "Cross-entropy is the negative log-likelihood of observed classes."],
                  ["5 · Multiclass model", "Softmax normalizes class scores into a probability distribution."],
                  ["6 · Evaluation", "Inspect accuracy, macro precision/recall/F1, and the confusion matrix."],
                ]).map(([title, description]) => (
              <Grid key={title} size={{ xs: 12, sm: 6, md: 4 }}>
                <Paper variant="outlined" sx={{ p: 1.5, height: "100%" }}>
                  <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
                  <Typography color="text.secondary">{description}</Typography>
                  {showMath && (
                    <Typography sx={{ mt: 1, fontFamily: "monospace" }}>
                      {modelType === "regression" ? "E(W)=½||XW−T||² + λ/2||W||²" : "E(W)=−Σₙ log p(tₙ|xₙ,W)+λ/2||W||²"}
                    </Typography>
                  )}
                </Paper>
              </Grid>
            ))}
          </Grid>
        </AccordionDetails>
      </Accordion>

      <Paper sx={{ p: 2, mt: 2 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <FormControl sx={{ minWidth: 220 }}>
              <InputLabel id="linear-source-label">Dataset</InputLabel>
              <Select
                labelId="linear-source-label"
                label="Dataset"
                value={source}
                onChange={(event) => {
                  const nextSource = event.target.value as "melbourne" | "synthetic";
                  setSource(nextSource);
                  const limit = nextSource === "synthetic"
                    ? 178
                    : options?.max_train_rows ?? 0;
                  setMaxTrainRows(limit);
                  setTrainRows(Math.max(1, Math.floor(limit * 0.7)));
                  setResult(null);
                }}
              >
                <MenuItem value="melbourne">Melbourne CSV</MenuItem>
                <MenuItem value="synthetic">Generated synthetic data</MenuItem>
              </Select>
            </FormControl>
            {modelType === "classification" && (
              <FormControl sx={{ minWidth: 220 }}>
                <InputLabel id="class-kind-label">Classification</InputLabel>
                <Select
                  labelId="class-kind-label"
                  label="Classification"
                  value={classKind}
                  onChange={(event) => setClassKind(event.target.value as ClassificationKind)}
                >
                  <MenuItem value="binary">Binary logistic</MenuItem>
                  <MenuItem value="multiclass">Multiclass softmax</MenuItem>
                </Select>
              </FormControl>
            )}
            {modelType === "regression" && (
              <TextField
                label="Polynomial degree"
                type="number"
                value={degree}
                slotProps={{ htmlInput: { min: 1, max: 8 } }}
                onChange={(event) => setDegree(Number(event.target.value))}
              />
            )}
            {modelType === "regression" && (
              <FormControl sx={{ minWidth: 240 }}>
                <InputLabel id="inference-mode-label">Inference</InputLabel>
                <Select
                  labelId="inference-mode-label"
                  label="Inference"
                  value={bayesian ? "bayesian" : "mle"}
                  onChange={(event) => setBayesian(event.target.value === "bayesian")}
                >
                  <MenuItem value="mle">Maximum likelihood / least squares</MenuItem>
                  <MenuItem value="bayesian">Bayesian linear regression</MenuItem>
                </Select>
              </FormControl>
            )}
            {modelType === "regression" && bayesian && (
              <TextField
                label="Noise precision β (optional)"
                type="number"
                value={noisePrecision}
                onChange={(event) => setNoisePrecision(event.target.value)}
                helperText="Leave blank to estimate from training residuals."
              />
            )}
          </Stack>
          {source === "melbourne" && options && (
            <>
              <Typography color="text.secondary">
                CSV has {options.total_rows.toLocaleString()} rows. Only numeric columns
                are shown; rows without target values are excluded.
              </Typography>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <FormControl fullWidth>
                  <InputLabel id="linear-features-label">Input features</InputLabel>
                  <Select
                    labelId="linear-features-label"
                    multiple
                    value={features}
                    input={<OutlinedInput label="Input features" />}
                    renderValue={(selected) => selected.join(", ")}
                    onChange={(event) => {
                      const selected = typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value;
                      setFeatures(selected);
                      setTargets((current) => current.filter((target) => !selected.includes(target)));
                      setResult(null);
                    }}
                  >
                    {options.features.filter((item) => !targets.includes(item)).map((item) => (
                      <MenuItem key={item} value={item}>
                        <Checkbox checked={features.includes(item)} /><ListItemText primary={item} />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl fullWidth>
                  <InputLabel id="linear-targets-label">Target columns</InputLabel>
                  <Select
                    labelId="linear-targets-label"
                    multiple
                    value={targets}
                    input={<OutlinedInput label="Target columns" />}
                    renderValue={(selected) => selected.join(", ")}
                    onChange={(event) => {
                      const chosen = typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value;
                      const selected = modelType === "classification" ? chosen.slice(-1) : chosen;
                      setTargets(selected);
                      setFeatures((current) => current.filter((feature) => !selected.includes(feature)));
                      setResult(null);
                    }}
                  >
                    {options.targets.filter((item) => !features.includes(item)).map((item) => (
                      <MenuItem key={item} value={item}>
                        <Checkbox checked={targets.includes(item)} /><ListItemText primary={item} />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {modelType === "classification" && targets.length > 0 && (
                  <TextField
                    label="Classes (bin continuous target)"
                    type="number"
                    value={targetBins}
                    slotProps={{ htmlInput: { min: 2, max: 20 } }}
                    onChange={(event) => setTargetBins(Number(event.target.value))}
                  />
                )}
                <TextField
                  label="Exact training rows"
                  type="number"
                  value={trainRows}
                  slotProps={{ htmlInput: { min: 1, max: maxTrainRows } }}
                  onChange={(event) => setTrainRows(Number(event.target.value))}
                  helperText={`Maximum ${maxTrainRows.toLocaleString()}; remaining eligible rows split to validation/test.`}
                  sx={{ minWidth: 240 }}
                />
              </Stack>
            </>
          )}
          {source === "synthetic" && (
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: "center" }}>
              <TextField
                label="Synthetic input features"
                type="number"
                value={syntheticInputs}
                slotProps={{ htmlInput: { min: 2, max: 20 } }}
                onChange={(event) => setSyntheticInputs(Number(event.target.value))}
              />
              {modelType === "regression" && (
                <TextField
                  label="Synthetic target columns"
                  type="number"
                  value={syntheticTargets}
                  slotProps={{ htmlInput: { min: 1, max: 10 } }}
                  onChange={(event) => setSyntheticTargets(Number(event.target.value))}
                />
              )}
              <Typography color="text.secondary">
                Generated dataset: {featureWidth} inputs and {targetWidth} output
                {targetWidth === 1 ? "" : "s"}.
              </Typography>
              <TextField
                label="Exact training rows"
                type="number"
                value={trainRows}
                slotProps={{ htmlInput: { min: 1, max: 178 } }}
                onChange={(event) => setTrainRows(Number(event.target.value))}
                helperText="Remaining generated examples are split for validation and test."
              />
            </Stack>
          )}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <FormControl sx={{ minWidth: 220 }}>
              <InputLabel id="solver-label">Regression solver</InputLabel>
              <Select
                labelId="solver-label"
                label="Regression solver"
                value={solver}
                disabled={modelType === "classification"}
                onChange={(event) => setSolver(event.target.value)}
              >
                <MenuItem value="least_squares">Least squares</MenuItem>
                <MenuItem value="gradient_descent">Gradient descent</MenuItem>
              </Select>
            </FormControl>
            <FormControl sx={{ minWidth: 200 }}>
              <InputLabel id="linear-optimizer-label">Optimizer</InputLabel>
              <Select
                labelId="linear-optimizer-label"
                label="Optimizer"
                value={optimizer}
                onChange={(event) => setOptimizer(event.target.value)}
              >
                <MenuItem value="batch">Batch GD</MenuItem>
                <MenuItem value="sgd">SGD</MenuItem>
                <MenuItem value="mini_batch">Mini-batch GD</MenuItem>
                <MenuItem value="momentum">Momentum</MenuItem>
                <MenuItem value="adam">Adam</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Learning rate" type="number" value={learningRate} onChange={(event) => setLearningRate(Number(event.target.value))} />
            <TextField label="Epochs" type="number" value={epochs} onChange={(event) => setEpochs(Number(event.target.value))} />
            <TextField label="Ridge λ" type="number" value={ridge} onChange={(event) => setRidge(Number(event.target.value))} />
            <Button variant="contained" disabled={loading || !canTrain} onClick={train}>
              {loading ? "Training..." : "Configure & train"}
            </Button>
          </Stack>
        </Stack>
      </Paper>
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {result && (
        <Stack spacing={2} sx={{ mt: 2 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Dataset split and selected columns</Typography>
            <Typography>
              Training / validation / test: {result.training_rows} / {result.validation_rows} / {result.test_rows}
            </Typography>
            <Typography color="text.secondary">
              Inputs ({result.feature_names.length}): {result.feature_names.join(", ")} ·
              Targets ({result.target_names.length}): {result.target_names.join(", ")}
            </Typography>
          </Paper>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Optimization loss</Typography>
            {lossPlot.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={lossPlot}>
                  <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="epoch" /><YAxis />
                  <Tooltip /><Legend />
                  <Line dataKey="training" stroke="#1976d2" dot={lossPlot.length === 1} />
                      <Line dataKey="validation" stroke="#ed6c02" dot={lossPlot.length === 1} />
                </LineChart>
              </ResponsiveContainer>
            ) : <Typography>Least squares solved analytically; one loss value recorded.</Typography>}
          </Paper>
          {modelType === "regression" ? (
            <>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">Actual vs predicted · {result.target_names[0]}</Typography>
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart>
                    <CartesianGrid /><XAxis type="number" dataKey="actual" name="Actual" />
                    <YAxis type="number" dataKey="predicted" name="Predicted" /><Tooltip />
                    <Scatter data={result.actual.map((row, i) => ({
                      actual: row[0],
                      predicted: result.predictive_std
                        ? result.predictive_mean[i]?.[0]
                        : result.predictions[i]?.[0],
                    }))} fill="#1976d2" />
                  </ScatterChart>
                </ResponsiveContainer>
              </Paper>
              {result.predictive_std && (
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">Bayesian predictive uncertainty</Typography>
                  <Typography color="text.secondary">
                    Posterior mean and one-standard-deviation predictive uncertainty on held-out examples.
                  </Typography>
                  <Box component="pre" sx={{ overflow: "auto", maxHeight: 240 }}>
                    {JSON.stringify({ mean: result.predictive_mean.slice(0, 10), standard_deviation: result.predictive_std.slice(0, 10) }, null, 2)}
                  </Box>
                </Paper>
              )}
            </>
          ) : (
            <>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">
                  Decision-region projection · {result.feature_names.slice(0, 2).join(" and ")}
                </Typography>
                <Typography color="text.secondary">
                  In dimensions above two, unshown features are held at their training means for this projection.
                </Typography>
                <ResponsiveContainer width="100%" height={360}>
                  <ScatterChart>
                    <CartesianGrid />
                    <XAxis type="number" dataKey="x" name={result.feature_names[0]} />
                    <YAxis type="number" dataKey="y" name={result.feature_names[1] ?? "0"} />
                    <Tooltip />
                    {result.classification_classes.map((className, index) => (
                      <Scatter
                        key={`region-${className}`}
                        name={`Region ${className}`}
                        data={result.decision_grid.filter((point) => point.class_index === index)}
                        fill={["#90caf9", "#ffcc80", "#a5d6a7", "#ce93d8"][index % 4]}
                        shape="square"
                      />
                    ))}
                    {result.classification_classes.map((className, index) => (
                      <Scatter
                        key={`sample-${className}`}
                        name={`Actual ${className}`}
                        data={result.classification_samples.filter((point) => point.actual === className)}
                        fill={["#1565c0", "#ef6c00", "#2e7d32", "#7b1fa2"][index % 4]}
                      />
                    ))}
                  </ScatterChart>
                </ResponsiveContainer>
              </Paper>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">Classification metrics</Typography>
                <Box component="pre" sx={{ overflow: "auto" }}>{JSON.stringify(result.metrics, null, 2)}</Box>
              </Paper>
            </>
          )}
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Linear parameter matrix</Typography>
            <Typography color="text.secondary">
              Coefficient matrix shape: {result.weights.length} × {result.weights[0]?.length ?? 0};
              first row contains the bias for each output.
            </Typography>
            <Box component="pre" sx={{ overflow: "auto", maxHeight: 260 }}>
              {JSON.stringify({ feature_names: result.feature_names, target_names: result.target_names, weights_including_bias: result.weights }, null, 2)}
            </Box>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" disabled={loading} onClick={traceStep}>Inspect one step</Button>
              <Button variant="contained" onClick={exportModel}>Export model</Button>
              {modelId && <Button component={Link} to="/linear-models/test">Test saved model {modelId}</Button>}
            </Stack>
          </Paper>
          {trace && (
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6">Step trace · gradients / residuals / curvature</Typography>
              <Box component="pre" sx={{ overflow: "auto", maxHeight: 320 }}>
                {JSON.stringify(trace, null, 2)}
              </Box>
            </Paper>
          )}
        </Stack>
      )}
    </Box>
  );
}
