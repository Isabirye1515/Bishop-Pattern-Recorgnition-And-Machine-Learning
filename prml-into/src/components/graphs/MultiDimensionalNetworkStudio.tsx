import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

type TaskType =
  | "regression"
  | "binary_classification"
  | "multiclass_classification"
  | "multilabel_classification";

type MatrixData = number[][] | { shape: number[]; message: string } | null;

interface TrainingResult {
  architecture: number[];
  task_type: TaskType;
  training_loss: number[];
  validation_loss: number[];
  metrics: Record<string, number>;
  shapes: {
    train_inputs: number[];
    validation_inputs: number[];
    test_inputs: number[];
    predictions: number[];
  };
}

interface DatasetOptions {
  features: string[];
  targets: string[];
  default_features: string[];
  default_targets: string[];
  total_rows: number;
  max_train_rows: number;
}

interface TraceResult {
  input: number[][];
  prediction: number[][];
  activations: Array<{
    pre_activation: number[][];
    output: number[][];
  }>;
  jacobian: {
    dY_dX: MatrixData;
    dY_dZ1: MatrixData;
    dZ1_dW1: MatrixData;
  };
  regularization_effect: {
    lambda: number;
    total_weight_norm_squared: number;
    effective_parameter_count: number;
    trainable_parameter_count: number;
  };
  hessian_summary: {
    method: string;
    eigenvalues: number[];
    diagonal: number[];
  } | null;
  optimizer_comparison: Record<string, unknown> | null;
  bayesian_uncertainty?: {
    method: string;
    predictive_variance: number[][];
    predictive_covariance: number[][][];
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `Request failed (${response.status}).`);
  }
  return result as T;
}

function createDataset(
  architecture: number[],
  taskType: TaskType,
): { inputs: number[][]; targets: number[][] | number[] } {
  const inputWidth = architecture[0];
  const outputWidth = architecture[architecture.length - 1];
  const inputs = Array.from({ length: 60 }, (_, sample) =>
    Array.from({ length: inputWidth }, (_, feature) =>
      Math.sin((sample + 1) * (feature + 1) * 0.19) +
      Math.cos((sample + 3) * (feature + 2) * 0.07),
    ),
  );
  if (taskType === "binary_classification") {
    return {
      inputs,
      targets: inputs.map((row) => Number(row.reduce((sum, value) => sum + value, 0) > 0)),
    };
  }
  if (taskType === "multiclass_classification") {
    return {
      inputs,
      targets: inputs.map((row) =>
        Math.abs(Math.round(row.reduce((sum, value, index) => sum + value * (index + 1), 0))) %
        outputWidth,
      ),
    };
  }
  if (taskType === "multilabel_classification") {
    return {
      inputs,
      targets: inputs.map((row, sample) =>
        Array.from(
          { length: outputWidth },
          (_, target) => Number(row[(sample + target) % inputWidth] > 0),
        ),
      ),
    };
  }
  return {
    inputs,
    targets: inputs.map((row, sample) =>
      Array.from({ length: outputWidth }, (_, output) =>
        row.reduce(
          (sum, value, feature) => sum + value * ((feature + output) % 3 + 1) * 0.25,
          0,
        ) + Math.sin(sample * 0.13 + output),
      ),
    ),
  };
}

function architectureWithSelectedWidths(
  currentText: string,
  inputWidth: number,
  outputWidth: number,
): string {
  const parsed = currentText.split(",").map((part) => Number(part.trim()));
  const hiddenWidths = parsed.length >= 3 && parsed.slice(1, -1).every(
    (width) => Number.isInteger(width) && width > 0,
  )
    ? parsed.slice(1, -1)
    : [5, 4];
  return [Math.max(1, inputWidth), ...hiddenWidths, Math.max(1, outputWidth)].join(", ");
}

function MatrixView({
  title,
  values,
}: {
  title: string;
  values: MatrixData;
}) {
  if (!values) return null;
  if (!Array.isArray(values)) {
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6">{title}</Typography>
        <Typography color="text.secondary">
          {values.message} Shape: {values.shape.join(" × ")}
        </Typography>
      </Paper>
    );
  }
  const scale = Math.max(1e-8, ...values.flat().map((value) => Math.abs(value)));
  return (
    <Paper variant="outlined" sx={{ p: 2, overflowX: "auto" }}>
      <Typography variant="h6" gutterBottom>{title}</Typography>
      <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
        {values.map((row, rowIndex) => (
          <Stack direction="row" spacing={0.5} key={`${title}-${rowIndex}`}>
            {row.map((value, columnIndex) => (
              <Box
                key={`${rowIndex}-${columnIndex}`}
                title={`Row ${rowIndex + 1}, column ${columnIndex + 1}: ${value.toPrecision(5)}`}
                sx={{
                  width: 58,
                  p: 0.6,
                  textAlign: "center",
                  borderRadius: 0.5,
                  fontSize: 12,
                  fontFamily: "monospace",
                  color: Math.abs(value) / scale > 0.5 ? "white" : "text.primary",
                  bgcolor: `rgba(25, 118, 210, ${0.08 + 0.82 * Math.abs(value) / scale})`,
                }}
              >
                {value.toPrecision(3)}
              </Box>
            ))}
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}

function NetworkDiagram({
  architecture,
  trace,
}: {
  architecture: number[];
  trace: TraceResult;
}) {
  const width = 780;
  const height = 260;
  const layerNodes = architecture.map((size) =>
    Array.from({ length: Math.min(size, 8) }, (_, index) => index),
  );
  const positions = layerNodes.map((nodes, layerIndex) =>
    nodes.map((nodeIndex) => ({
      x: 45 + (width - 90) * layerIndex / Math.max(1, architecture.length - 1),
      y: height / 2 + (nodeIndex - (nodes.length - 1) / 2) * 30,
    })),
  );
  const values = [trace.input[0], ...trace.activations.map((layer) => layer.output[0])];
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6">Layer routing</Typography>
      <Box sx={{ overflowX: "auto" }}>
        <svg width={width} height={height} role="img" aria-label="Network layer diagram">
          {positions.slice(0, -1).flatMap((nodes, layerIndex) =>
            nodes.flatMap((source, sourceIndex) =>
              positions[layerIndex + 1].map((target, targetIndex) => (
                <line
                  key={`${layerIndex}-${sourceIndex}-${targetIndex}`}
                  x1={source.x + 12}
                  y1={source.y}
                  x2={target.x - 12}
                  y2={target.y}
                  stroke="#90a4ae"
                  strokeWidth={1}
                  opacity={0.45}
                />
              )),
            ),
          )}
          {positions.map((nodes, layerIndex) =>
            nodes.map((position, nodeIndex) => {
              const value = values[layerIndex]?.[nodeIndex] ?? 0;
              return (
                <g key={`${layerIndex}-${nodeIndex}`}>
                  <circle
                    cx={position.x}
                    cy={position.y}
                    r={11}
                    fill={Math.abs(value) > 0.1 ? "#1976d2" : "#b0bec5"}
                  />
                  <text
                    x={position.x}
                    y={position.y + 28}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#455a64"
                  >
                    {value.toFixed(2)}
                  </text>
                </g>
              );
            }),
          )}
          {architecture.map((size, layerIndex) => (
            <text
              key={`label-${layerIndex}`}
              x={positions[layerIndex][0]?.x ?? 0}
              y={20}
              textAnchor="middle"
              fontSize={12}
              fill="#263238"
            >
              {layerIndex === 0 ? "Input" : layerIndex === architecture.length - 1 ? "Output" : `Hidden ${layerIndex}`}
              {` (${size})`}
            </text>
          ))}
        </svg>
      </Box>
    </Paper>
  );
}

function LossChart({
  training,
  validation,
}: {
  training: number[];
  validation: number[];
}) {
  const maximum = Math.max(...training, ...validation, 1e-8);
  const points = (values: number[]) =>
    values
      .filter((_, index) => index % Math.ceil(values.length / 120) === 0)
      .map((value, index, sampled) => {
        const x = sampled.length === 1 ? 10 : 10 + index * 580 / (sampled.length - 1);
        const y = 155 - value / maximum * 140;
        return `${x},${y}`;
      })
      .join(" ");
  return (
    <svg
      viewBox="0 0 600 180"
      width="100%"
      height="180"
      role="img"
      aria-label="Training and validation loss curves"
    >
      <line x1="10" y1="155" x2="590" y2="155" stroke="#90a4ae" />
      <polyline points={points(training)} fill="none" stroke="#1976d2" strokeWidth="2" />
      {validation.length > 0 && (
        <polyline points={points(validation)} fill="none" stroke="#ed6c02" strokeWidth="2" />
      )}
      <text x="12" y="174" fontSize="11" fill="#1976d2">Training</text>
      <text x="82" y="174" fontSize="11" fill="#ed6c02">Validation</text>
    </svg>
  );
}

export default function MultiDimensionalNetworkStudio() {
  const [architectureText, setArchitectureText] = useState("3, 5, 4, 2");
  const [datasetSource, setDatasetSource] = useState<"melbourne" | "synthetic">("melbourne");
  const [featureOptions, setFeatureOptions] = useState<string[]>([]);
  const [targetOptions, setTargetOptions] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const [targets, setTargets] = useState<string[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [maxTrainRows, setMaxTrainRows] = useState(0);
  const [trainingRows, setTrainingRows] = useState(0);
  const [taskType, setTaskType] = useState<TaskType>("regression");
  const [epochs, setEpochs] = useState(120);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrainingResult | null>(null);
  const [trace, setTrace] = useState<TraceResult | null>(null);
  const [paradigm, setParadigm] = useState<"mle" | "bayesian">("mle");
  const [optimizer, setOptimizer] = useState<"sgd" | "momentum" | "adam">("sgd");

  useEffect(() => {
    let active = true;
    fetch("/api/neural-network/features")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load dataset columns.");
        return body as DatasetOptions;
      })
      .then((options) => {
        if (!active) return;
        const initialTargets = options.default_targets;
        setFeatureOptions(options.features);
        setTargetOptions(options.targets);
        setFeatures(options.default_features);
        setTargets(initialTargets);
        setTotalRows(options.total_rows);
        setMaxTrainRows(options.max_train_rows);
        setTrainingRows(Math.max(1, Math.floor(options.max_train_rows * 0.7)));
        setArchitectureText((current) =>
          architectureWithSelectedWidths(
            current,
            options.default_features.length,
            initialTargets.length,
          ),
        );
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load dataset columns.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (targets.length === 0) return;
    let active = true;
    const query = new URLSearchParams();
    targets.forEach((target) => query.append("targets", target));
    fetch(`/api/neural-network/features?${query.toString()}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not inspect target rows.");
        return body as DatasetOptions;
      })
      .then((options) => {
        if (!active) return;
        setMaxTrainRows(options.max_train_rows);
        setTrainingRows((current) =>
          current === 0
            ? Math.max(1, Math.floor(options.max_train_rows * 0.7))
            : Math.min(current, options.max_train_rows),
        );
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not inspect target rows.");
        }
      });
    return () => {
      active = false;
    };
  }, [targets]);

  const train = async () => {
    setLoading(true);
    setError("");
    setTrace(null);
    try {
      let architecture = architectureText
        .split(",")
        .map((width) => Number(width.trim()));
      if (datasetSource === "melbourne") {
        if (features.length === 0 || targets.length === 0) {
          throw new Error("Select at least one feature and one target column.");
        }
        architecture = [...architecture];
        architecture[0] = features.length;
        architecture[architecture.length - 1] = targets.length;
      }
      if (architecture.some((width) => !Number.isInteger(width) || width < 1)) {
        throw new Error("Enter comma-separated positive integer layer widths.");
      }
      if (architecture.length < 2) {
        throw new Error("Include at least an input width and output width.");
      }
      const activeTaskType = datasetSource === "melbourne" ? "regression" : taskType;
      if (activeTaskType === "binary_classification" && architecture.at(-1) !== 1) {
        throw new Error("Binary classification needs one output unit.");
      }
      if (
        activeTaskType === "multiclass_classification" &&
        (architecture.at(-1) ?? 0) < 2
      ) {
        throw new Error("Multiclass classification needs at least two output units.");
      }

      await postJson("/api/neural-network/configure", {
        architecture,
        task_type: activeTaskType,
        learning_rate: 0.02,
        regularization: 0.001,
        random_seed: 7,
      });
      if (datasetSource === "melbourne") {
        await postJson("/api/neural-network/dataset/from-csv", {
          features,
          targets,
          train_rows: trainingRows,
          random_seed: 7,
        });
      } else {
        const dataset = createDataset(architecture, taskType);
        await postJson("/api/neural-network/dataset", {
          ...dataset,
          random_seed: 7,
        });
      }
      const trained = await postJson<TrainingResult>(
        "/api/neural-network/train",
        { data_mode: "custom", epochs, random_seed: 7 },
      );
      setResult(trained);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Training failed.");
    } finally {
      setLoading(false);
    }
  };

  const traceStep = async () => {
    setLoading(true);
    setError("");
    try {
      const traced = await postJson<TraceResult>(
        "/api/neural-network/step-trace",
        { sample_index: 0, paradigm, optimizer, include_hessian: true },
      );
      setTrace(traced);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Trace failed.");
    } finally {
      setLoading(false);
    }
  };

  const downloadArtifact = async () => {
    setError("");
    try {
      const response = await fetch("/api/neural-network/export", { method: "POST" });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error || "Export failed.");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "bishop-neural-network.zip";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Export failed.");
    }
  };

  return (
    <Box sx={{ p: 3, pt: 10, maxWidth: 1400, mx: "auto" }}>
      <Typography variant="h4" gutterBottom>
        Multidimensional Network Studio
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Configure arbitrary layer widths and output dimensions. Use numeric columns from
        the Melbourne CSV for regression, or switch to generated data for classification demos.
      </Typography>
      <Button
        component={Link}
        to="/neural-network/test"
        variant="outlined"
        sx={{ mb: 2 }}
      >
        Test this model
      </Button>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <FormControl sx={{ minWidth: 230 }}>
              <InputLabel id="dataset-source-label">Dataset</InputLabel>
              <Select
                labelId="dataset-source-label"
                label="Dataset"
                value={datasetSource}
                onChange={(event) => {
                  const source = event.target.value as "melbourne" | "synthetic";
                  setDatasetSource(source);
                  if (source === "melbourne") setTaskType("regression");
                  setResult(null);
                  setTrace(null);
                }}
              >
                <MenuItem value="melbourne">Melbourne CSV</MenuItem>
                <MenuItem value="synthetic">Generated demo data</MenuItem>
              </Select>
            </FormControl>
            <TextField
              fullWidth
              label="Architecture (input, hidden..., output)"
              value={architectureText}
              onChange={(event) => {
                setArchitectureText(event.target.value);
                setResult(null);
                setTrace(null);
              }}
              helperText={
                datasetSource === "melbourne"
                  ? "Input/output widths follow the selected feature/target counts; edit hidden widths here."
                  : "Example: 3, 5, 4, 2"
              }
            />
          </Stack>
          {datasetSource === "melbourne" && (
            <>
              <Typography variant="body2" color="text.secondary">
                CSV rows: {totalRows.toLocaleString()}. Choose numeric feature and target
                columns; a column cannot be both. Rows without selected targets are excluded.
              </Typography>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <FormControl fullWidth>
                  <InputLabel id="multi-input-features-label">Input features</InputLabel>
                  <Select
                    labelId="multi-input-features-label"
                    multiple
                    value={features}
                    onChange={(event) => {
                      const selected = typeof event.target.value === "string"
                        ? event.target.value.split(",")
                        : event.target.value;
                      const remainingTargets = targets.filter((target) => !selected.includes(target));
                      setFeatures(selected);
                      setTargets(remainingTargets);
                      setArchitectureText((current) =>
                        architectureWithSelectedWidths(
                          current,
                          selected.length,
                          remainingTargets.length,
                        ),
                      );
                      setResult(null);
                      setTrace(null);
                    }}
                    input={<OutlinedInput label="Input features" />}
                    renderValue={(selected) => selected.join(", ")}
                  >
                    {featureOptions
                      .filter((feature) => !targets.includes(feature))
                      .map((feature) => (
                        <MenuItem key={feature} value={feature}>
                          <Checkbox checked={features.includes(feature)} />
                          <ListItemText primary={feature} />
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
                <FormControl fullWidth>
                  <InputLabel id="multi-target-columns-label">Target columns</InputLabel>
                  <Select
                    labelId="multi-target-columns-label"
                    multiple
                    value={targets}
                    onChange={(event) => {
                      const selected = typeof event.target.value === "string"
                        ? event.target.value.split(",")
                        : event.target.value;
                      const remainingFeatures = features.filter((feature) => !selected.includes(feature));
                      setTargets(selected);
                      setFeatures(remainingFeatures);
                      setArchitectureText((current) =>
                        architectureWithSelectedWidths(
                          current,
                          remainingFeatures.length,
                          selected.length,
                        ),
                      );
                      setResult(null);
                      setTrace(null);
                    }}
                    input={<OutlinedInput label="Target columns" />}
                    renderValue={(selected) => selected.join(", ")}
                  >
                    {targetOptions
                      .filter((target) => !features.includes(target))
                      .map((target) => (
                        <MenuItem key={target} value={target}>
                          <Checkbox checked={targets.includes(target)} />
                          <ListItemText primary={target} />
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
                <TextField
                  label="Rows used for training"
                  type="number"
                  value={trainingRows}
                  slotProps={{ htmlInput: { min: 1, max: maxTrainRows, step: 1 } }}
                  onChange={(event) => {
                    setTrainingRows(Number(event.target.value));
                    setResult(null);
                    setTrace(null);
                  }}
                  helperText={`Choose 1–${maxTrainRows.toLocaleString()}; remaining eligible rows are split evenly for validation and test.`}
                  sx={{ minWidth: 260 }}
                />
              </Stack>
            </>
          )}
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: "center" }}>
            <FormControl sx={{ minWidth: 250 }}>
              <InputLabel id="task-type-label">Task</InputLabel>
              <Select
                labelId="task-type-label"
                label="Task"
                value={datasetSource === "melbourne" ? "regression" : taskType}
                onChange={(event) => {
                  setTaskType(event.target.value as TaskType);
                  setResult(null);
                  setTrace(null);
                }}
              >
                <MenuItem value="regression">Multi-output regression</MenuItem>
                <MenuItem value="binary_classification" disabled={datasetSource === "melbourne"}>
                  Binary classification
                </MenuItem>
                <MenuItem value="multiclass_classification" disabled={datasetSource === "melbourne"}>
                  Multiclass classification
                </MenuItem>
                <MenuItem value="multilabel_classification" disabled={datasetSource === "melbourne"}>
                  Multilabel classification
                </MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Epochs"
              type="number"
              value={epochs}
              slotProps={{ htmlInput: { min: 1, max: 5000 } }}
              onChange={(event) => setEpochs(Number(event.target.value))}
              sx={{ width: 130 }}
            />
            <Button
              variant="contained"
              disabled={
                loading ||
                (datasetSource === "melbourne" &&
                  (features.length === 0 ||
                    targets.length === 0 ||
                    trainingRows < 1 ||
                    trainingRows > maxTrainRows))
              }
              onClick={train}
            >
              {loading ? "Working..." : "Configure & train"}
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {result && (
        <Stack spacing={2}>
          <Paper sx={{ p: 2 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{
                alignItems: { md: "center" },
                justifyContent: "space-between",
              }}
            >
              <Box>
                <Typography variant="h6">
                  Architecture: {result.architecture.join(" → ")}
                </Typography>
                <Typography color="text.secondary">
                  Train/validation/test inputs:{" "}
                  {result.shapes.train_inputs[0]}/
                  {result.shapes.validation_inputs[0]}/
                  {result.shapes.test_inputs[0]} · output shape{" "}
                  {result.shapes.predictions.join(" × ")}
                </Typography>
                {datasetSource === "melbourne" && (
                  <Typography color="text.secondary">
                    Inputs: {features.join(", ")} · Targets: {targets.join(", ")}
                  </Typography>
                )}
                <Typography>
                  {Object.entries(result.metrics)
                    .map(([name, value]) => `${name}: ${value.toFixed(4)}`)
                    .join(" · ")}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <InputLabel id="optimizer-label">Optimizer</InputLabel>
                  <Select
                    labelId="optimizer-label"
                    label="Optimizer"
                    value={optimizer}
                    onChange={(event) =>
                      setOptimizer(event.target.value as "sgd" | "momentum" | "adam")
                    }
                  >
                    <MenuItem value="sgd">SGD</MenuItem>
                    <MenuItem value="momentum">Momentum</MenuItem>
                    <MenuItem value="adam">Adam</MenuItem>
                  </Select>
                </FormControl>
                <Button variant="outlined" disabled={loading} onClick={traceStep}>
                  Step backward + update
                </Button>
                <Button variant="outlined" onClick={downloadArtifact}>
                  Export model + inference
                </Button>
              </Stack>
            </Stack>
          </Paper>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Training and validation loss</Typography>
            <LossChart training={result.training_loss} validation={result.validation_loss} />
          </Paper>
          {trace && (
            <>
              <NetworkDiagram architecture={result.architecture} trace={trace} />
              <Stack direction={{ xs: "column", lg: "row" }} spacing={2}>
                <Box sx={{ flex: 1 }}>
                  <MatrixView title="Output sensitivity · ∂Y / ∂X" values={trace.jacobian.dY_dX} />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <MatrixView title="Error routing · ∂Y / ∂Z⁽¹⁾" values={trace.jacobian.dY_dZ1} />
                </Box>
              </Stack>
              <MatrixView
                title="First-layer weight sensitivity · ∂Z⁽¹⁾ / ∂W⁽¹⁾"
                values={trace.jacobian.dZ1_dW1}
              />
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">Regularization effect</Typography>
                <Typography>
                  λ={trace.regularization_effect.lambda.toPrecision(3)} · total ‖W‖²=
                  {trace.regularization_effect.total_weight_norm_squared.toPrecision(4)} ·
                  effective parameters {trace.regularization_effect.effective_parameter_count}/
                  {trace.regularization_effect.trainable_parameter_count}
                </Typography>
              </Paper>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">Hessian curvature estimate</Typography>
                {trace.hessian_summary ? (
                  <>
                    <Typography color="text.secondary">
                      {trace.hessian_summary.method} · diagonal estimates shown for {trace.hessian_summary.diagonal.length} parameters
                    </Typography>
                    <Typography sx={{ mt: 1, overflowWrap: "anywhere" }}>
                      Curvature eigenvalues: {trace.hessian_summary.eigenvalues.map((value) => value.toPrecision(3)).join(", ")}
                    </Typography>
                  </>
                ) : <Typography>Run a labeled trace to estimate curvature.</Typography>}
              </Paper>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6">One-step optimizer comparison</Typography>
                <FormControl size="small" sx={{ mt: 1, minWidth: 210 }}>
                  <InputLabel id="paradigm-label">Inference paradigm</InputLabel>
                  <Select
                    labelId="paradigm-label"
                    label="Inference paradigm"
                    value={paradigm}
                    onChange={(event) => setParadigm(event.target.value as "mle" | "bayesian")}
                  >
                    <MenuItem value="mle">Maximum likelihood</MenuItem>
                    <MenuItem value="bayesian">Laplace Bayesian</MenuItem>
                  </Select>
                </FormControl>
                <Box component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12, mt: 1 }}>
                  {JSON.stringify(trace.optimizer_comparison, null, 2)}
                </Box>
              </Paper>
              {trace.bayesian_uncertainty && (
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">Bayesian predictive uncertainty</Typography>
                  <Typography color="text.secondary">
                    {trace.bayesian_uncertainty.method}; diagonal entries are predictive variances.
                  </Typography>
                  <Box component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12 }}>
                    {JSON.stringify(
                      {
                        predictive_variance: trace.bayesian_uncertainty.predictive_variance,
                        predictive_covariance: trace.bayesian_uncertainty.predictive_covariance,
                      },
                      null,
                      2,
                    )}
                  </Box>
                </Paper>
              )}
            </>
          )}
        </Stack>
      )}
    </Box>
  );
}
