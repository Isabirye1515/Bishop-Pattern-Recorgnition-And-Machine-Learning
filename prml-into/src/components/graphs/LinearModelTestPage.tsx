import { useEffect, useState } from "react";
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

interface SavedLinearModel {
  model_id: string;
  model_type: "regression" | "classification";
  feature_names: string[];
  target_names: string[];
  polynomial_degree: number;
  classes?: Array<string | number>;
}

interface TestRow {
  row_number: number;
  feature_values: Record<string, number>;
  actual_targets: Record<string, number | string>;
}

interface Evaluation {
  metrics: Record<string, unknown>;
  observations: number;
  predictions: unknown[];
  actual: unknown[];
  target_names: string[];
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body as T;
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

export default function LinearModelTestPage() {
  const [models, setModels] = useState<SavedLinearModel[]>([]);
  const [modelId, setModelId] = useState("");
  const model = models.find((item) => item.model_id === modelId);
  const [rows, setRows] = useState<TestRow[]>([]);
  const [rowNumber, setRowNumber] = useState<number | "">("");
  const [row, setRow] = useState<TestRow | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [threshold, setThreshold] = useState(0.5);
  const [prediction, setPrediction] = useState<Record<string, unknown> | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getJson<{ models: SavedLinearModel[] }>("/api/linear-models/models")
      .then(({ models: saved }) => {
        if (!active) return;
        setModels(saved);
        setModelId(saved[0]?.model_id ?? "");
      })
      .catch((caught: unknown) =>
        active && setError(caught instanceof Error ? caught.message : "Could not load models."),
      );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!model) return;
    let active = true;
    getJson<{ rows: TestRow[] }>(
      `/api/linear-models/models/${encodeURIComponent(model.model_id)}/test-rows`,
    )
      .then(({ rows: savedRows }) => {
        if (!active) return;
        setRows(savedRows);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load test rows.");
      });
    return () => {
      active = false;
    };
  }, [model]);

  const selectRow = (number: number) => {
    const selected = rows.find((item) => item.row_number === number) ?? null;
    setRow(selected);
    setRowNumber(selected?.row_number ?? "");
    setValues(Object.fromEntries(
      (model?.feature_names ?? []).map((name) => [
        name,
        String(selected?.feature_values[name] ?? 0),
      ]),
    ));
    setPrediction(null);
    setEvaluation(null);
    setError("");
  };

  const predict = async () => {
    if (!model) return;
    setLoading(true);
    setError("");
    try {
      const inputs = Object.fromEntries(model.feature_names.map((name) => {
        const value = Number(values[name]);
        if (values[name]?.trim() === "" || !Number.isFinite(value)) {
          throw new Error(`Enter a finite value for ${name}.`);
        }
        return [name, value];
      }));
      const response = await postJson<Record<string, unknown>>(
        `/api/linear-models/models/${encodeURIComponent(model.model_id)}/predict`,
        { ...inputs, threshold },
      );
      setPrediction(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const evaluate = async () => {
    if (!model) return;
    setLoading(true);
    setError("");
    try {
      setEvaluation(await postJson<Evaluation>(
        `/api/linear-models/models/${encodeURIComponent(model.model_id)}/evaluate`,
        { threshold },
      ));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Evaluation failed.");
    } finally {
      setLoading(false);
    }
  };

  const compareRegression = () => {
    if (!row || !model || !prediction) return null;
    const raw = prediction.predictions;
    if (!Array.isArray(raw)) return null;
    const valuesOut = Array.isArray(raw[0]) ? raw[0] : raw;
    return model.target_names.flatMap((name, index) => {
      const predicted = valuesOut[index];
      const actual = row.actual_targets[name];
      if (typeof predicted !== "number" || typeof actual !== "number") return [];
      return [{
        name,
        actual,
        predicted,
        error: predicted - actual,
      }];
    });
  };

  return (
    <Box sx={{ p: 3, pt: 10, maxWidth: 1100, mx: "auto" }}>
      <Typography variant="h4" gutterBottom>Test saved linear models</Typography>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button component={Link} to="/linear-models">Linear Models</Button>
        <Button component={Link} to="/linear-models/regression">Regression studio</Button>
        <Button component={Link} to="/linear-models/classification">Classification studio</Button>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {models.length === 0 ? (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6">No saved linear models</Typography>
          <Typography color="text.secondary">
            Train and export a regression or classification model to test it here.
          </Typography>
        </Paper>
      ) : (
        <Stack spacing={2}>
          <Paper sx={{ p: 2 }}>
            <FormControl fullWidth>
              <InputLabel id="linear-model-select-label">Saved model</InputLabel>
              <Select
                labelId="linear-model-select-label"
                label="Saved model"
                value={modelId}
                onChange={(event) => {
                  setModelId(event.target.value);
                  setRows([]);
                  setRow(null);
                  setRowNumber("");
                  setPrediction(null);
                  setEvaluation(null);
                  setValues({});
                }}
              >
                {models.map((item) => (
                  <MenuItem key={item.model_id} value={item.model_id}>
                    {item.model_id} · {item.model_type}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {model && (
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Features in saved order: {model.feature_names.join(", ")} · targets:{" "}
                {model.target_names.join(", ")} · polynomial degree {model.polynomial_degree}
              </Typography>
            )}
          </Paper>
          {model && (
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Select held-out row</Typography>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel id="linear-test-row-label">Held-out example</InputLabel>
                <Select
                  labelId="linear-test-row-label"
                  label="Held-out example"
                  value={rowNumber}
                  onChange={(event) => selectRow(Number(event.target.value))}
                >
                  {rows.map((item) => (
                    <MenuItem key={item.row_number} value={item.row_number}>
                      Test row {item.row_number} ·{" "}
                      {Object.entries(item.actual_targets)
                        .map(([name, value]) => `${name}: ${value}`)
                        .join(", ")}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Grid container spacing={1.5}>
                {model.feature_names.map((name) => (
                  <Grid key={name} size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      fullWidth
                      type="number"
                      label={name}
                      value={values[name] ?? ""}
                      onChange={(event) => {
                        setValues((current) => ({ ...current, [name]: event.target.value }));
                        setRow(null);
                        setRowNumber("");
                        setPrediction(null);
                      }}
                    />
                  </Grid>
                ))}
              </Grid>
              {model.model_type === "classification" && model.classes?.length === 2 && (
                <TextField
                  label="Classification threshold"
                  type="number"
                  value={threshold}
                  slotProps={{ htmlInput: { min: 0, max: 1, step: 0.05 } }}
                  onChange={(event) => {
                    setThreshold(Number(event.target.value));
                    setPrediction(null);
                  }}
                  helperText="Predict the positive class when its probability reaches this threshold."
                  sx={{ mt: 2 }}
                />
              )}
              <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                <Button variant="contained" disabled={loading} onClick={predict}>Predict</Button>
                <Button variant="outlined" disabled={loading} onClick={evaluate}>Evaluate held-out set</Button>
              </Stack>
              {row && (
                <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
                  <Typography sx={{ fontWeight: 700 }}>Known answer</Typography>
                  {Object.entries(row.actual_targets).map(([name, value]) => (
                    <Typography key={name}>{name}: {String(value)}</Typography>
                  ))}
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    The selected row’s exact features have been filled from the exported artifact.
                  </Typography>
                </Paper>
              )}
              {prediction && (
                <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
                  <Typography sx={{ fontWeight: 700 }}>Prediction result</Typography>
                  <Box component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                    {JSON.stringify(prediction, null, 2)}
                  </Box>
                  {model.model_type === "regression" && compareRegression()?.map((item) => (
                    <Typography key={item.name}>
                      {item.name}: actual {item.actual.toPrecision(6)} · predicted{" "}
                      {item.predicted.toPrecision(6)} · residual{" "}
                      {item.error.toPrecision(6)}
                    </Typography>
                  ))}
                  {model.model_type === "classification" && row && (
                    <Typography>
                      {String(prediction.predictions)} compared with actual{" "}
                      {Object.values(row.actual_targets).map(String).join(", ")} ·{" "}
                      {String(prediction.predictions) === Object.values(row.actual_targets).map(String).join(", ")
                        ? "correct"
                        : "incorrect"}
                      {Array.isArray(prediction.probabilities) &&
                        Array.isArray(prediction.probabilities[0]) && (
                          <> · confidence {(Math.max(
                            ...(prediction.probabilities[0] as number[]),
                          ) * 100).toFixed(1)}%</>
                        )}
                    </Typography>
                  )}
                </Paper>
              )}
              {evaluation && (
                <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
                  <Typography sx={{ fontWeight: 700 }}>
                    Held-out evaluation · {evaluation.observations} examples
                  </Typography>
                  <Box component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                    {JSON.stringify(evaluation.metrics, null, 2)}
                  </Box>
                </Paper>
              )}
            </Paper>
          )}
        </Stack>
      )}
    </Box>
  );
}
