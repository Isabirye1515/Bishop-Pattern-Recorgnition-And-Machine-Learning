import { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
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

const FEATURE_NAMES = [
  "Rooms",
  "Distance",
  "Bedroom2",
  "Bathroom",
  "Car",
  "Landsize",
  "BuildingArea",
  "YearBuilt",
  "Propertycount",
];

interface TrainingResponse {
  hidden_units: number;
  epochs: number;
  learning_rate: number;
  regularization: number;
  training_loss: number[];
  validation_loss: number[];
  metrics: { mse: number; rmse: number; mae: number; r2: number };
  predictions: Array<{ actual: number; predicted: number; residual: number }>;
  test_rows: Array<{
    row_number: number;
    feature_values: Record<string, number | null>;
    actual: number;
    predicted: number;
    error: number;
    absolute_error: number;
  }>;
}

const formatPrice = (value: number, showSign = false) =>
  new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
    ...(showSign ? { signDisplay: "always" as const } : {}),
  }).format(value);

export default function NeuralNetworkPage() {
  const [features, setFeatures] = useState(FEATURE_NAMES);
  const [hiddenUnits, setHiddenUnits] = useState(10);
  const [learningRate, setLearningRate] = useState(0.01);
  const [epochs, setEpochs] = useState(300);
  const [regularization, setRegularization] = useState(0.0001);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrainingResponse | null>(null);
  const [selectedRowNumber, setSelectedRowNumber] = useState<number | "">("");

  const toggleFeature = (feature: string) => {
    setFeatures((current) =>
      current.includes(feature)
        ? current.filter((item) => item !== feature)
        : [...current, feature],
    );
  };

  const train = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/neural-network/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          features,
          hidden_units: hiddenUnits,
          learning_rate: learningRate,
          epochs,
          regularization,
          batch_size: 128,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Training failed.");
      setResult(body);
      setSelectedRowNumber(body.test_rows[0]?.row_number ?? "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Training failed.");
    } finally {
      setLoading(false);
    }
  };

  const lossData = result?.training_loss.map((value, index) => ({
    epoch: index + 1,
    training: value,
    validation: result.validation_loss[index],
  }));
  const selectedTestRow = result?.test_rows.find(
    (row) => row.row_number === selectedRowNumber,
  );

  return (
    <Box sx={{ p: 3, pt: 10 }}>
      <Typography variant="h4" gutterBottom>
        Bishop Chapter 5 Neural Network
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Features</Typography>
            {FEATURE_NAMES.map((feature) => (
              <FormControlLabel
                key={feature}
                control={
                  <Checkbox
                    checked={features.includes(feature)}
                    onChange={() => toggleFeature(feature)}
                  />
                }
                label={feature}
              />
            ))}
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
              disabled={loading || features.length === 0}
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
                  <Typography variant="h6">Inspect a held-out test row</Typography>
                  <Typography color="text.secondary" sx={{ mb: 1 }}>
                    These rows were not used to train the model. Compare the
                    known price with the model's prediction.
                  </Typography>
                  <TextField
                    select
                    fullWidth
                    label="Dataset row"
                    value={selectedRowNumber}
                    onChange={(event) =>
                      setSelectedRowNumber(Number(event.target.value))
                    }
                  >
                    {result.test_rows.map((row) => (
                      <MenuItem key={row.row_number} value={row.row_number}>
                        Row {row.row_number} — actual {formatPrice(row.actual)}
                      </MenuItem>
                    ))}
                  </TextField>
                  {selectedTestRow && (
                    <>
                      <Grid container spacing={1} sx={{ mt: 1 }}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Actual price: {formatPrice(selectedTestRow.actual)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Predicted price: {formatPrice(selectedTestRow.predicted)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Absolute error: {formatPrice(selectedTestRow.absolute_error)}
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <Paper variant="outlined" sx={{ p: 1.5 }}>
                            Error (predicted - actual):{" "}
                            {formatPrice(selectedTestRow.error, true)}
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
                <Paper sx={{ p: 2 }}>RMSE: AUD {result.metrics.rmse.toLocaleString()}</Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper sx={{ p: 2 }}>MAE: AUD {result.metrics.mae.toLocaleString()}</Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper sx={{ p: 2 }}>R²: {result.metrics.r2.toFixed(3)}</Paper>
              </Grid>
              <Grid size={12}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">Predicted vs actual</Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <ScatterChart>
                      <CartesianGrid />
                      <XAxis type="number" dataKey="actual" name="Actual" />
                      <YAxis type="number" dataKey="predicted" name="Predicted" />
                      <Tooltip />
                      <Scatter name="Price" data={result.predictions} fill="#1976d2" />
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
