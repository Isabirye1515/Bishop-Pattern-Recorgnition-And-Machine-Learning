import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

interface ModelInfo {
  model_id: string;
  model_available: boolean;
  trained: boolean;
  mode?: "melbourne" | "custom";
  architecture?: number[];
  task_type?: string;
  output_size?: number;
  input_size?: number;
  input_features?: string[];
  target_names?: string[];
  test_samples?: number;
}

interface EvaluationResult {
  metrics: Record<string, number>;
  observations: number;
  features?: string[];
  predictions?: number[] | number[][];
  targets?: number[] | number[][];
}

interface SavedTestRow {
  row_number: number;
  feature_values: Record<string, number>;
  actual_targets: Record<string, number>;
}

async function readJson(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Expected JSON from the API, received ${contentType || "no content type"}.`);
  }
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) {
    throw new Error("The API returned an invalid response.");
  }
  return body as Record<string, unknown>;
}

function parseNumericRecord(value: unknown): Record<string, number> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" && Number.isFinite(entry[1]),
    ),
  );
}

function firstPrediction(response: unknown): number[] | null {
  if (typeof response !== "object" || response === null) return null;
  const predictions = (response as Record<string, unknown>).predictions;
  if (!Array.isArray(predictions)) return null;
  const values = Array.isArray(predictions[0]) ? predictions[0] : predictions;
  return values.every((value) => typeof value === "number" && Number.isFinite(value))
    ? values
    : null;
}

async function postJson<T>(url: string, value: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(typeof body.error === "string" ? body.error : `Request failed (${response.status}).`);
  }
  return body as T;
}

function parseModelInfo(body: Record<string, unknown>): ModelInfo {
  const architecture = Array.isArray(body.architecture)
    ? body.architecture.filter((width): width is number => typeof width === "number")
    : undefined;
  const inputFeatures = Array.isArray(body.input_features)
    ? body.input_features.filter((feature): feature is string => typeof feature === "string")
    : undefined;
  return {
    model_id: typeof body.model_id === "string" ? body.model_id : "",
    model_available: body.model_available === true,
    trained: body.trained === true,
    mode: body.mode === "melbourne" || body.mode === "custom" ? body.mode : undefined,
    architecture,
    task_type: typeof body.task_type === "string" ? body.task_type : undefined,
    output_size: typeof body.output_size === "number" ? body.output_size : undefined,
    input_size: typeof body.input_size === "number" ? body.input_size : undefined,
    input_features: inputFeatures,
    target_names: Array.isArray(body.target_names)
      ? body.target_names.filter((name): name is string => typeof name === "string")
      : undefined,
    test_samples: typeof body.test_samples === "number" ? body.test_samples : undefined,
  };
}

async function fetchSavedModels(): Promise<ModelInfo[]> {
  const response = await fetch("/api/neural-network/models");
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(typeof body.error === "string" ? body.error : "Could not load saved models.");
  }
  return Array.isArray(body.models)
    ? body.models.map((item) => parseModelInfo(item as Record<string, unknown>))
    : [];
}

export default function NeuralNetworkTestPage() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [testRows, setTestRows] = useState<SavedTestRow[]>([]);
  const [selectedRowNumber, setSelectedRowNumber] = useState<number | "">("");
  const [selectedTestRow, setSelectedTestRow] = useState<SavedTestRow | null>(null);
  const [testRowsError, setTestRowsError] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [prediction, setPrediction] = useState<unknown>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectModel = useCallback((info: ModelInfo | null) => {
    setModel(info);
    setTestRows([]);
    setSelectedRowNumber("");
    setSelectedTestRow(null);
    setTestRowsError("");
    setValues(
      Object.fromEntries((info?.input_features ?? []).map((name) => [name, "0"])),
    );
    setPrediction(null);
    setEvaluation(null);
  }, []);

  useEffect(() => {
    if (!model?.model_id) return;
    let active = true;
    fetch(`/api/neural-network/models/${encodeURIComponent(model.model_id)}/test-rows`)
      .then(async (response) => {
        const body = await readJson(response);
        if (!response.ok) {
          throw new Error(typeof body.error === "string" ? body.error : "Could not load held-out rows.");
        }
        return body;
      })
      .then((body) => {
        if (!active) return;
        const rows = Array.isArray(body.rows)
          ? body.rows.flatMap((item): SavedTestRow[] => {
              if (typeof item !== "object" || item === null) return [];
              const row = item as Record<string, unknown>;
              if (typeof row.row_number !== "number") return [];
              return [{
                row_number: row.row_number,
                feature_values: parseNumericRecord(row.feature_values),
                actual_targets: parseNumericRecord(row.actual_targets),
              }];
            })
          : [];
        setTestRows(rows);
        setTestRowsError("");
      })
      .catch((caught: unknown) => {
        if (active) {
          setTestRows([]);
          setTestRowsError(
            caught instanceof Error ? caught.message : "Could not load held-out rows.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [model?.model_id]);

  const refreshModels = useCallback(async () => {
    try {
      const savedModels = await fetchSavedModels();
      setModels(savedModels);
      const selected = savedModels.find((item) => item.model_id === model?.model_id)
        ?? savedModels[0]
        ?? null;
      setError("");
      if (selected?.model_id !== model?.model_id) {
        selectModel(selected);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load saved models.");
    }
  }, [model, selectModel]);

  useEffect(() => {
    let active = true;
    fetchSavedModels()
      .then((savedModels) => {
        if (!active) return;
        setModels(savedModels);
        selectModel(savedModels[0] ?? null);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load saved models.");
        }
      });
    return () => {
      active = false;
    };
  }, [selectModel]);

  const predict = async () => {
    if (!model?.input_features || !model.mode || !model.model_id) return;
    setLoading(true);
    setError("");
    setPrediction(null);
    try {
      const inputs = model.input_features.map((name) => {
        const value = Number(values[name]);
        if (values[name]?.trim() === "" || !Number.isFinite(value)) {
          throw new Error(`Enter a finite number for ${name}.`);
        }
        return value;
      });
      const body = model.mode === "melbourne"
        ? Object.fromEntries(model.input_features.map((name, index) => [name, inputs[index]]))
        : { inputs };
      setPrediction(
        await postJson<Record<string, unknown>>(
          `/api/neural-network/models/${encodeURIComponent(model.model_id)}/predict`,
          body,
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const evaluate = async () => {
    if (!model?.model_id) return;
    setLoading(true);
    setError("");
    setEvaluation(null);
    try {
      setEvaluation(
        await postJson<EvaluationResult>(
          `/api/neural-network/models/${encodeURIComponent(model.model_id)}/evaluate`,
          {},
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Evaluation failed.");
    } finally {
      setLoading(false);
    }
  };
  const selectTestRow = (rowNumber: number) => {
    const row = testRows.find((item) => item.row_number === rowNumber) ?? null;
    setSelectedRowNumber(row?.row_number ?? "");
    setSelectedTestRow(row);
    setValues(
      Object.fromEntries(
        (model?.input_features ?? []).map((name) => [
          name,
          row?.feature_values[name] === undefined
            ? "0"
            : String(row.feature_values[name]),
        ]),
      ),
    );
    setPrediction(null);
    setEvaluation(null);
    setError("");
  };

  return (
    <Box sx={{ p: 3, pt: 10, maxWidth: 1100, mx: "auto" }}>
      <Typography variant="h4" gutterBottom>Test a trained neural network</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Choose an exported model from the project’s <code>modles/</code> folder, enter its
        input features to predict, or evaluate it against its saved held-out test data.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {models.length === 0 ? (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>No exported models found</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Train a network, then use its Export button. The exported artifact is saved under
            <code> modles/</code> in the project and remains available after backend restarts.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button component={Link} to="/neural-network" variant="contained">
              Train with Melbourne features
            </Button>
            <Button component={Link} to="/neural-network/multidimensional" variant="outlined">
              Configure another network
            </Button>
            <Button onClick={() => void refreshModels()} variant="text">
              Refresh saved models
            </Button>
          </Stack>
        </Paper>
      ) : model && (
        <Stack spacing={2}>
          <Paper sx={{ p: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel id="saved-model-select-label">Saved model</InputLabel>
              <Select
                labelId="saved-model-select-label"
                label="Saved model"
                value={model.model_id}
                onChange={(event) => {
                  const selected = models.find((item) => item.model_id === event.target.value);
                  selectModel(selected ?? null);
                }}
              >
                {models.map((item) => (
                  <MenuItem key={item.model_id} value={item.model_id}>
                    {item.model_id}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography variant="h6">Saved model: {model.model_id}</Typography>
            <Typography>
              {model.mode === "melbourne" ? "Melbourne regression" : "Custom network"} ·{" "}
              {model.task_type} · architecture {model.architecture?.join(" → ")}
            </Typography>
            <Typography color="text.secondary">
              {model.test_samples} held-out test examples · {model.input_size} input features
            </Typography>
            <Button onClick={() => void refreshModels()} variant="text" size="small">
              Refresh saved models
            </Button>
          </Paper>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Predict from input values</Typography>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel id="saved-test-row-label">Load held-out test row</InputLabel>
              <Select
                labelId="saved-test-row-label"
                label="Load held-out test row"
                value={selectedRowNumber}
                onChange={(event) => selectTestRow(Number(event.target.value))}
              >
                <MenuItem value="">
                  <em>Enter values manually</em>
                </MenuItem>
                {testRows.map((row) => (
                  <MenuItem key={row.row_number} value={row.row_number}>
                    Held-out row {row.row_number}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {testRowsError && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {testRowsError} Manual prediction is still available.
              </Alert>
            )}
            {selectedTestRow && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Actual target values for this held-out row:{" "}
                {Object.entries(selectedTestRow.actual_targets)
                  .map(([name, value]) => `${name}: ${value}`)
                  .join(" · ")}
                . Its feature values have been loaded into the fields below.
              </Alert>
            )}
            <Grid container spacing={1.5}>
              {(model.input_features ?? []).map((name) => (
                <Grid key={name} size={{ xs: 12, sm: 6, md: 4 }}>
                  <TextField
                    fullWidth
                    type="number"
                    label={name}
                    value={values[name] ?? "0"}
                    onChange={(event) => {
                      setValues((current) => ({ ...current, [name]: event.target.value }));
                      setSelectedRowNumber("");
                      setSelectedTestRow(null);
                    }}
                  />
                </Grid>
              ))}
            </Grid>
            <Button
              variant="contained"
              sx={{ mt: 2 }}
              disabled={loading}
              onClick={predict}
            >
              {loading ? "Working..." : "Predict"}
            </Button>
            {prediction !== null && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle1">Prediction result</Typography>
                <Box component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {JSON.stringify(prediction, null, 2)}
                </Box>
              </Box>
            )}
            {selectedTestRow && model.task_type === "regression" && prediction !== null && (
              <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
                <Typography variant="subtitle1">
                  Prediction error against held-out answer
                </Typography>
                {(() => {
                  const predictedValues = firstPrediction(prediction);
                  if (!predictedValues) {
                    return <Typography color="text.secondary">Could not read numeric predictions.</Typography>;
                  }
                  const targetNames = model.target_names ?? Object.keys(selectedTestRow.actual_targets);
                  return targetNames.map((target, index) => {
                    const actual = selectedTestRow.actual_targets[target];
                    const predictedValue = predictedValues[index];
                    if (actual === undefined || predictedValue === undefined) return null;
                    const difference = predictedValue - actual;
                    return (
                      <Typography key={target}>
                        {target}: actual {actual.toPrecision(6)} · predicted{" "}
                        {predictedValue.toPrecision(6)} · error (predicted − actual){" "}
                        {difference.toPrecision(6)}
                      </Typography>
                    );
                  });
                })()}
              </Paper>
            )}
          </Paper>

          <Paper sx={{ p: 2 }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{
                justifyContent: "space-between",
                alignItems: { sm: "center" },
              }}
            >
              <Box>
                <Typography variant="h6">Held-out evaluation</Typography>
                <Typography color="text.secondary">
                  Measures performance on examples excluded from training.
                </Typography>
              </Box>
              <Button variant="outlined" disabled={loading} onClick={evaluate}>
                Evaluate test set
              </Button>
            </Stack>
            {evaluation && (
              <>
                <Typography sx={{ mt: 2 }}>
                  {evaluation.observations} examples ·{" "}
                  {Object.entries(evaluation.metrics)
                    .map(([name, value]) => `${name}: ${value.toFixed(4)}`)
                    .join(" · ")}
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  Predictions and targets: {JSON.stringify({
                    predictions: evaluation.predictions?.slice(0, 5),
                    targets: evaluation.targets?.slice(0, 5),
                  })}
                </Typography>
              </>
            )}
          </Paper>
        </Stack>
      )}
    </Box>
  );
}
