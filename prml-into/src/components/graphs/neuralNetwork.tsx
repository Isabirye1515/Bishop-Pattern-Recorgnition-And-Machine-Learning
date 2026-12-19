import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Button,
  Checkbox,
  FormControl,
  Grid,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  TextField,
  Typography,
} from "@mui/material";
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

interface TargetMetrics {
  mse: number;
  rmse: number;
  mae: number;
  r2: number;
}

interface TrainingResponse {
  targets: string[];
  training_rows: number;
  validation_rows: number;
  test_rows_count: number;
  hidden_units: number;
  epochs: number;
  learning_rate: number;
  regularization: number;
  training_loss: number[];
  validation_loss: number[];
  metrics: TargetMetrics;
  metrics_by_target: Record<string, TargetMetrics>;
  predictions: Array<{ actual: number; predicted: number; residual: number }>;
  predictions_by_target: Record<
    string,
    Array<{ actual: number; predicted: number; residual: number }>
  >;
  test_rows?: Array<{
    row_number: number;
    feature_values: Record<string, number | null>;
    actual: number;
    predicted: number;
    error: number;
    absolute_error: number;
    actual_by_target: Record<string, number>;
    predicted_by_target: Record<string, number>;
  }>;
}

interface DatasetOptions {
  features: string[];
  targets: string[];
  default_features: string[];
  default_targets: string[];
  total_rows: number;
  max_train_rows: number;
}

const formatTargetValue = (value: number, target: string, showSign = false) =>
  target === "Price"
    ? new Intl.NumberFormat("en-AU", {
        style: "currency",
        currency: "AUD",
        maximumFractionDigits: 0,
        ...(showSign ? { signDisplay: "always" as const } : {}),
      }).format(value)
    : new Intl.NumberFormat("en-AU", {
        maximumFractionDigits: 3,
        ...(showSign ? { signDisplay: "always" as const } : {}),
      }).format(value);

export default function NeuralNetworkPage() {
  const [featureOptions, setFeatureOptions] = useState<string[]>([]);
  const [targetOptions, setTargetOptions] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const [targets, setTargets] = useState<string[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [maxTrainRows, setMaxTrainRows] = useState(0);
  const [trainingRows, setTrainingRows] = useState(0);
  const [reportTarget, setReportTarget] = useState("");
  const [hiddenUnits, setHiddenUnits] = useState(10);
  const [learningRate, setLearningRate] = useState(0.01);
  const [epochs, setEpochs] = useState(300);
  const [regularization, setRegularization] = useState(0.0001);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrainingResponse | null>(null);
  const [exportedModelId, setExportedModelId] = useState("");
  const [selectedRowNumber, setSelectedRowNumber] = useState<number | "">("");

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
        const defaults = options.default_targets;
        setFeatureOptions(options.features);
        setTargetOptions(options.targets);
        setFeatures(options.default_features);
        setTargets(defaults);
        setReportTarget(defaults[0] ?? "");
        setTotalRows(options.total_rows);
        setMaxTrainRows(options.max_train_rows);
        setTrainingRows(Math.max(1, Math.floor(options.max_train_rows * 0.7)));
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
    setExportedModelId("");
    try {
      const response = await fetch("/api/neural-network/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          features,
          targets,
          train_rows: trainingRows,
          hidden_units: hiddenUnits,
          learning_rate: learningRate,
          epochs,
          regularization,
          batch_size: 128,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Training failed.");
      if (!Array.isArray(body.test_rows)) {
        throw new Error(
          "Training returned an unexpected response. Please retry the Melbourne training request.",
        );
      }
      setResult(body);
      setSelectedRowNumber(body.test_rows[0]?.row_number ?? "");
      setReportTarget(body.targets[0] ?? "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Training failed.");
    } finally {
      setLoading(false);
    }
  };

  const exportModel = async () => {
    setExporting(true);
    setError("");
    setExportedModelId("");
    try {
      const response = await fetch("/api/neural-network/export", { method: "POST" });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(
          typeof body.error === "string" ? body.error : "Model export failed.",
        );
      }

      const downloadUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = "bishop-neural-network.zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setExportedModelId(response.headers.get("X-Model-Id") ?? "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Model export failed.");
    } finally {
      setExporting(false);
    }
  };

  const lossData = result?.training_loss.map((value, index) => ({
    epoch: index + 1,
    training: value,
    validation: result.validation_loss[index],
  }));
  const selectedTestRow = result?.test_rows?.find(
    (row) => row.row_number === selectedRowNumber,
  );
  const selectedMetrics = result
    ? result.metrics_by_target[reportTarget] ?? result.metrics
    : null;
  const selectedPredictions = result
    ? result.predictions_by_target[reportTarget] ?? result.predictions
    : [];
  const selectedActual = selectedTestRow
    ? selectedTestRow.actual_by_target[reportTarget] ?? selectedTestRow.actual
    : 0;
  const selectedPrediction = selectedTestRow
    ? selectedTestRow.predicted_by_target[reportTarget] ?? selectedTestRow.predicted
    : 0;
  const selectedError = selectedPrediction - selectedActual;

  return (
    <Box sx={{ p: 3, pt: 10 }}>
      <Typography variant="h4" gutterBottom>
        Bishop Chapter 5 Neural Network
      </Typography>
      <Button
        component={Link}
        to="/neural-network/multidimensional"
        variant="outlined"
        sx={{ mb: 2, mr: 1 }}
      >
        Open multidimensional studio
      </Button>
      <Button
        component={Link}
        to="/neural-network/test"
        variant="outlined"
        sx={{ mb: 2, mr: 1 }}
      >
        Test trained model
      </Button>
      <Button
        variant="contained"
        disabled={!result || loading || exporting}
        onClick={exportModel}
        sx={{ mb: 2 }}
      >
        {exporting ? "Exporting..." : "Export model"}
      </Button>
      {exportedModelId && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Saved model {exportedModelId}; the export bundle has been downloaded.
        </Typography>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Choose training data columns</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              This CSV has {totalRows.toLocaleString()} rows. Select numeric columns for
              inputs and one or more output targets.
            </Typography>
            <FormControl fullWidth margin="dense">
              <InputLabel id="training-features-label">Input features</InputLabel>
              <Select
                labelId="training-features-label"
                multiple
                value={features}
                onChange={(event) => {
                  const selected = typeof event.target.value === "string"
                    ? event.target.value.split(",")
                    : event.target.value;
                  setFeatures(selected);
                  setTargets((current) => current.filter((target) => !selected.includes(target)));
                  setResult(null);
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
            <FormControl fullWidth margin="dense">
              <InputLabel id="training-targets-label">Target columns</InputLabel>
              <Select
                labelId="training-targets-label"
                multiple
                value={targets}
                onChange={(event) => {
                  const selected = typeof event.target.value === "string"
                    ? event.target.value.split(",")
                    : event.target.value;
                  setTargets(selected);
                  setFeatures((current) => current.filter((feature) => !selected.includes(feature)));
                  setReportTarget(selected[0] ?? "");
                  setResult(null);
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
              fullWidth
              margin="dense"
              label="Rows used for training"
              type="number"
              value={trainingRows}
              onChange={(event) => {
                setTrainingRows(Number(event.target.value));
                setResult(null);
              }}
              helperText={`Choose 1–${maxTrainRows.toLocaleString()} training rows. The remaining eligible rows are split evenly between validation and test.`}
            />
            <TextField
              fullWidth
              margin="dense"
              label="Hidden neurons"
              type="number"
              value={hiddenUnits}
              onChange={(event) => setHiddenUnits(Number(event.target.value))}
            />
            <TextField
              fullWidth
              margin="dense"
              label="Learning rate"
              type="number"
              value={learningRate}
              onChange={(event) => setLearningRate(Number(event.target.value))}
            />
            <TextField
              fullWidth
              margin="dense"
              label="Epochs"
              type="number"
              value={epochs}
              onChange={(event) => setEpochs(Number(event.target.value))}
            />
            <TextField
              fullWidth
              margin="dense"
              label="Regularization"
              type="number"
              value={regularization}
              onChange={(event) => setRegularization(Number(event.target.value))}
            />
            <Button
              fullWidth
              variant="contained"
              sx={{ mt: 2 }}
              disabled={
                loading ||
                featureOptions.length === 0 ||
                features.length === 0 ||
                targets.length === 0 ||
                trainingRows < 1 ||
                trainingRows > maxTrainRows
              }
              onClick={train}
            >
              {loading ? "Training..." : "Train model"}
            </Button>
            {error && <Typography color="error" sx={{ mt: 2 }}>{error}</Typography>}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          {result && (
            <Grid container spacing={2}>
              <Grid size={12}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">
                    Inspect a held-out test row · {reportTarget}
                  </Typography>
                  <Typography color="text.secondary" sx={{ mb: 1 }}>
                    Training used {result.training_rows.toLocaleString()} rows;
                    {" "}{result.validation_rows.toLocaleString()} more were used for
                    validation and {result.test_rows_count.toLocaleString()} for testing.
                    Select a held-out row to compare its actual and predicted target.
                  </Typography>
                  {result.targets.length > 1 && (
                    <TextField
                      select
                      fullWidth
                      label="Target to inspect"
                      value={reportTarget}
                      onChange={(event) => setReportTarget(event.target.value)}
                      sx={{ mb: 1 }}
                    >
                      {result.targets.map((target) => (
                        <MenuItem key={target} value={target}>{target}</MenuItem>
                      ))}
                    </TextField>
                  )}
                  <TextField
                    select
                    fullWidth
                    label="Dataset row"
                    value={selectedRowNumber}
                    onChange={(event) =>
                      setSelectedRowNumber(Number(event.target.value))
                    }
                  >
                    {(result.test_rows ?? []).map((row) => (
                      <MenuItem key={row.row_number} value={row.row_number}>
                        Row {row.row_number} — actual{" "}
                        {formatTargetValue(
                          row.actual_by_target[reportTarget] ?? row.actual,
                          reportTarget,
                        )}
                      </MenuItem>
                    ))}
                  </TextField>
                  {selectedTestRow && (
                    <>
                      <Grid container spacing={1} sx={{ mt: 1 }}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Actual {reportTarget}:{" "}
                            {formatTargetValue(selectedActual, reportTarget)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Predicted {reportTarget}:{" "}
                            {formatTargetValue(selectedPrediction, reportTarget)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Absolute error:{" "}
                            {formatTargetValue(Math.abs(selectedError), reportTarget)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Error (predicted - actual): {formatTargetValue(
                              selectedError,
                              reportTarget,
                              true,
                            )}
                          </Paper>
                        </Grid>
                      </Grid>
                      <Typography sx={{ mt: 1 }}>
                        Input values:{" "}
                        {Object.entries(selectedTestRow.feature_values)
                          .map(([name, value]) => `${name}: ${value ?? "missing"}`)
                          .join(", ")}
                      </Typography>
                    </>
                  )}
                </Paper>
              </Grid>
              <Grid size={12}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">Training loss</Typography>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={lossData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="epoch" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="training" stroke="#1976d2" dot={false} />
                      <Line type="monotone" dataKey="validation" stroke="#ed6c02" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper sx={{ p: 2 }}>
                  {reportTarget} RMSE: {selectedMetrics?.rmse.toLocaleString()}
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper sx={{ p: 2 }}>
                  {reportTarget} MAE: {selectedMetrics?.mae.toLocaleString()}
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper sx={{ p: 2 }}>R²: {selectedMetrics?.r2.toFixed(3)}</Paper>
              </Grid>
              <Grid size={12}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">Predicted vs actual: {reportTarget}</Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <ScatterChart>
                      <CartesianGrid />
                      <XAxis type="number" dataKey="actual" name="Actual" />
                      <YAxis type="number" dataKey="predicted" name="Predicted" />
                      <Tooltip />
                      <Scatter name={reportTarget} data={selectedPredictions} fill="#1976d2" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </Paper>
              </Grid>
            </Grid>
          )}
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mt: 2 }}>
        <Typography variant="h6">Mathematical structure</Typography>
        <Typography>
          A^(1) = XW^(1) + b^(1), Z^(1) = tanh(A^(1)),
          and Y = Z^(1)W^(2) + b^(2). Training minimizes 1/2 mean
          (Y-T)^2 plus lambda/2 sum_l |W^(l)|^2.
        </Typography>
      </Paper>
    </Box>
  );
}
