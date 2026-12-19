import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  TextField,
  Typography,
} from "@mui/material";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

import { getFromServer } from "../../utils";

type Point = {
  x: number | string;
  y: number;
};

type DistributionResponse = {
  kind?: "continuous" | "categorical" | "discrete";
  feature?: string;
  target?: string;
  given?: Record<string, string | number>;
  data: Point[];
  observations_used?: number;
  error?: string;
};

type ModelCurve = {
  family: string;
  kind: "continuous" | "discrete";
  data: Array<Record<string, number>>;
  series: string[];
};

const API = "/api/distribution";

const numericFeatures = [
  "Rooms",
  "Price",
  "Distance",
  "Bedroom2",
  "Bathroom",
  "Car",
  "Landsize",
  "BuildingArea",
  "YearBuilt",
  "Lattitude",
  "Longtitude",
  "Propertycount",
];

const categoricalFeatures = [
  "Type",
  "Method",
  "SellerG",
  "CouncilArea",
  "Regionname",
];

const allFeatures = [
  ...numericFeatures,
  ...categoricalFeatures,
];

export default function DistributionExplorer() {
  const [family, setFamily] = useState("gaussian");
  const [modelParameters, setModelParameters] = useState<Record<string, string>>({
    mu: "0",
    sigma: "1",
  });
  const [modelCurve, setModelCurve] = useState<ModelCurve | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState("");
  const [marginalFeature, setMarginalFeature] =
    useState("Rooms");

  const [marginalResult, setMarginalResult] =
    useState<DistributionResponse | null>(null);

  const [target, setTarget] = useState("Price");

  const [givenFeatures, setGivenFeatures] =
    useState<string[]>(["Rooms"]);

  const [givenValues, setGivenValues] =
    useState<Record<string, string>>({
      Rooms: "4",
    });

  const [conditionalResult, setConditionalResult] =
    useState<DistributionResponse | null>(null);

  const [loadingMarginal, setLoadingMarginal] =
    useState(false);

  const [loadingConditional, setLoadingConditional] =
    useState(false);

  const [error, setError] = useState("");

  const [bandwidth, setBandwidth] = useState("0.3");
  const [points, setPoints] = useState("100");

  const familyParameters: Record<string, Array<{ key: string; label: string }>> = {
    gaussian: [{ key: "mu", label: "Mean μ" }, { key: "sigma", label: "Standard deviation σ" }],
    gamma: [{ key: "shape", label: "Shape α" }, { key: "scale", label: "Scale θ" }],
    beta: [{ key: "alpha", label: "Shape α" }, { key: "beta", label: "Shape β" }],
    poisson: [{ key: "rate", label: "Rate λ" }],
    binomial: [{ key: "trials", label: "Trials n" }, { key: "probability", label: "Success probability p" }],
    bernoulli: [{ key: "probability", label: "Success probability p" }],
    dirichlet: [{ key: "alpha_values", label: "Concentration vector α (comma-separated)" }],
  };

  const familyDefaults: Record<string, Record<string, string>> = {
    gaussian: { mu: "0", sigma: "1" },
    gamma: { shape: "2", scale: "1" },
    beta: { alpha: "2", beta: "2" },
    poisson: { rate: "4" },
    binomial: { trials: "10", probability: "0.5" },
    bernoulli: { probability: "0.5" },
    dirichlet: { alpha_values: "2,2,2" },
  };

  const loadParametricCurve = async () => {
    setModelLoading(true);
    setModelError("");
    setModelCurve(null);
    try {
      const params = new URLSearchParams({
        family,
        points,
        ...modelParameters,
      });
      const response = await fetch(`/api/distribution/model?${params}`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "Could not calculate distribution.",
        );
      }
      setModelCurve(payload as ModelCurve);
    } catch (error) {
      setModelError(error instanceof Error ? error.message : "Could not calculate distribution.");
    } finally {
      setModelLoading(false);
    }
  };

  // Validate common graph settings before making requests.
  const validateSettings = () => {
    const bandwidthValue = Number(bandwidth);
    const pointsValue = Number(points);

    if (
      !Number.isFinite(bandwidthValue) ||
      bandwidthValue <= 0
    ) {
      throw new Error("KDE bandwidth must be greater than zero.");
    }

    if (
      !Number.isInteger(pointsValue) ||
      pointsValue < 20 ||
      pointsValue > 500
    ) {
      throw new Error(
        "Graph points must be an integer between 20 and 500."
      );
    }
  };

  // 1. Marginal distribution: P(X)
  const loadMarginal = async () => {
    setError("");
    setLoadingMarginal(true);
    setMarginalResult(null);

    try {
      validateSettings();

      const params = new URLSearchParams({
        feature: marginalFeature,
        bandwidth,
        points,
      });

      await getFromServer(
        `${API}/marginal?${params.toString()}`,
        (result: DistributionResponse) => {
          if (result.error) {
            setError(result.error);
            return;
          }

          setMarginalResult(result);
        }
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load marginal distribution."
      );
    } finally {
      setLoadingMarginal(false);
    }
  };

  // 2. Conditional distribution: P(Target | conditions)
  const loadConditional = async () => {
    setError("");
    setLoadingConditional(true);
    setConditionalResult(null);

    try {
      validateSettings();

      if (givenFeatures.length === 0) {
        throw new Error(
          "Select at least one conditioning feature."
        );
      }

      if (givenFeatures.includes(target)) {
        throw new Error(
          "The target cannot also be a conditioning feature."
        );
      }

      const given: Record<string, string | number> = {};

      for (const feature of givenFeatures) {
        const rawValue = givenValues[feature]?.trim();

        if (!rawValue) {
          throw new Error(`Enter a value for ${feature}.`);
        }

        if (numericFeatures.includes(feature)) {
          const numericValue = Number(rawValue);

          if (!Number.isFinite(numericValue)) {
            throw new Error(
              `${feature} must have a valid numeric value.`
            );
          }

          given[feature] = numericValue;
        } else {
          given[feature] = rawValue;
        }
      }

      const params = new URLSearchParams({
        target,
        given: JSON.stringify(given),
        bandwidth,
        points,
      });

      await getFromServer(
        `${API}/conditional?${params.toString()}`,
        (result: DistributionResponse) => {
          if (result.error) {
            setError(result.error);
            return;
          }

          setConditionalResult(result);
        }
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load conditional distribution."
      );
    } finally {
      setLoadingConditional(false);
    }
  };

  // Display discrete probabilities as bars and continuous
  // probability densities as curves.
  const renderGraph = (
    result: DistributionResponse,
    xLabel: string
  ) => {
    const isDiscrete =
      result.kind === "categorical" ||
      result.kind === "discrete";

    if (!result.data?.length) {
      return (
        <Alert severity="info" sx={{ mt: 2 }}>
          No observations were returned for this distribution.
        </Alert>
      );
    }

    if (isDiscrete) {
      return (
        <ResponsiveContainer width="100%" height={320}>
          <LineChart
            data={result.data}
            margin={{
              top: 10,
              right: 15,
              left: 5,
              bottom: 35,
            }}
          >
            <CartesianGrid strokeDasharray="3 3" />

            <XAxis
              dataKey="x"
              interval={0}
              angle={-25}
              textAnchor="end"
              height={65}
              label={{
                value: xLabel,
                position: "insideBottom",
                offset: -20,
              }}
            />

            <YAxis
              domain={[0, 1]}
              tickFormatter={(value) =>
                `${(Number(value) * 100).toFixed(0)}%`
              }
            />

            <Tooltip
              formatter={(value) => [
                `${(Number(value) * 100).toFixed(2)}%`,
                "Probability",
              ]}
              labelFormatter={(value) =>
                `${xLabel}: ${value}`
              }
            />

            <Line
              type="monotone"
              dataKey="y"
              name="Probability"
              stroke="#1976d2"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={320}>
        <LineChart
          data={result.data}
          margin={{
            top: 10,
            right: 15,
            left: 5,
            bottom: 35,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />

          <XAxis
            dataKey="x"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(value) =>
              Number(value).toLocaleString()
            }
            label={{
              value: xLabel,
              position: "insideBottom",
              offset: -20,
            }}
          />

          <YAxis
            tickFormatter={(value) =>
              Number(value).toFixed(4)
            }
          />

          <Tooltip
            formatter={(value) => [
              Number(value).toFixed(6),
              "Density",
            ]}
            labelFormatter={(value) =>
              `${xLabel}: ${Number(value).toLocaleString()}`
            }
          />

          <Line
            type="monotone"
            dataKey="y"
            name="Density"
            stroke="#1976d2"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    );
  };

  return (
    <Box
      sx={{
        width: "100%",
        p: { xs: 2, md: 4 },
        pt: { xs: 11, md: 12 },
        pb: 6,
        maxWidth: 1400,
        mx: "auto",
      }}
    >
      <Typography
        variant="h4"
        gutterBottom
        sx={{ textAlign: "center", fontWeight: 800, letterSpacing: "-0.03em" }}
      >
        Probability Distribution Explorer
      </Typography>

      <Typography color="text.secondary" sx={{ mb: 4, mx: "auto", maxWidth: 760, textAlign: "center" }}>
        Explore marginal and conditional distributions from
        the Melbourne housing dataset.
      </Typography>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {/* Shared graph settings */}
      <Paper
        elevation={2}
        sx={{
          p: 3,
          mb: 4,
          border: "1px solid",
          borderColor: "rgba(148, 163, 184, 0.22)",
          borderRadius: 3,
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
        }}
      >
        <Typography variant="h6" gutterBottom>
          Distribution settings
        </Typography>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              label="KDE bandwidth"
              type="number"
              value={bandwidth}
              slotProps={{
                htmlInput: {
                  min: 0.01,
                  step: 0.05,
                },
              }}
              onChange={(event) =>
                setBandwidth(event.target.value)
              }
              helperText="Controls the smoothness of continuous density curves."
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              label="Graph points"
              type="number"
              value={points}
              slotProps={{
                htmlInput: {
                  min: 20,
                  max: 500,
                  step: 10,
                },
              }}
              onChange={(event) =>
                setPoints(event.target.value)
              }
              helperText="Number of points used to draw continuous curves."
            />
          </Grid>
        </Grid>
      </Paper>

      <Grid container spacing={3}>
        {/* Marginal distribution */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: "100%",
              border: "1px solid",
              borderColor: "rgba(148, 163, 184, 0.22)",
              borderRadius: 3,
              boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
            }}
          >
            <Typography variant="h6" gutterBottom>
              1. Marginal distribution
            </Typography>

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 2 }}
            >
              Examine one feature without fixing the values
              of other features: P(X).
            </Typography>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel id="marginal-feature-label">
                Feature
              </InputLabel>

              <Select
                labelId="marginal-feature-label"
                value={marginalFeature}
                label="Feature"
                onChange={(event) => {
                  setMarginalFeature(event.target.value);
                  setMarginalResult(null);
                }}
              >
                {allFeatures.map((feature) => (
                  <MenuItem key={feature} value={feature}>
                    {feature}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              variant="contained"
              onClick={loadMarginal}
              disabled={loadingMarginal}
              sx={{ mb: 3 }}
            >
              {loadingMarginal
                ? "Loading..."
                : "Plot marginal distribution"}
            </Button>

            {loadingMarginal && (
              <CircularProgress size={24} sx={{ ml: 2 }} />
            )}

            {marginalResult && (
              <>
                <Typography variant="subtitle1" gutterBottom>
                  {marginalResult.feature ?? marginalFeature}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                >
                  Observations used:{" "}
                  {marginalResult.observations_used ?? "N/A"}
                </Typography>

                {renderGraph(
                  marginalResult,
                  marginalFeature
                )}
              </>
            )}
          </Paper>
        </Grid>

        {/* Conditional distribution */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: "100%",
              border: "1px solid",
              borderColor: "rgba(148, 163, 184, 0.22)",
              borderRadius: 3,
              boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
            }}
          >
            <Typography variant="h6" gutterBottom>
              2. Conditional distribution
            </Typography>

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 2 }}
            >
              Examine a target feature given one or more
              selected conditions: P(X | Y).
            </Typography>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel id="target-feature-label">
                Target feature
              </InputLabel>

              <Select
                labelId="target-feature-label"
                value={target}
                label="Target feature"
                onChange={(event) => {
                  const nextTarget = event.target.value;

                  setTarget(nextTarget);
                  setGivenFeatures((previous) =>
                    previous.filter(
                      (feature) => feature !== nextTarget
                    )
                  );
                  setConditionalResult(null);
                }}
              >
                {allFeatures
                  .filter(
                    (feature) =>
                      !givenFeatures.includes(feature)
                  )
                  .map((feature) => (
                    <MenuItem key={feature} value={feature}>
                      {feature}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel id="conditioning-features-label">
                Conditioning features
              </InputLabel>

              <Select
                labelId="conditioning-features-label"
                multiple
                value={givenFeatures}
                onChange={(event) => {
                  const value = event.target.value;

                  const selected =
                    typeof value === "string"
                      ? value.split(",")
                      : value;

                  setGivenFeatures(
                    selected.filter(
                      (feature) => feature !== target
                    )
                  );

                  setConditionalResult(null);
                }}
                input={
                  <OutlinedInput label="Conditioning features" />
                }
                renderValue={(selected) => (
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 0.5,
                    }}
                  >
                    {selected.map((feature) => (
                      <Chip key={feature} label={feature} />
                    ))}
                  </Box>
                )}
              >
                {allFeatures
                  .filter((feature) => feature !== target)
                  .map((feature) => (
                    <MenuItem key={feature} value={feature}>
                      {feature}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>

            {givenFeatures.map((feature) => (
              <TextField
                key={feature}
                fullWidth
                label={`${feature} value`}
                placeholder={
                  numericFeatures.includes(feature)
                    ? "Enter a number"
                    : "Enter a category"
                }
                type={
                  numericFeatures.includes(feature)
                    ? "number"
                    : "text"
                }
                value={givenValues[feature] ?? ""}
                onChange={(event) => {
                  setGivenValues((previous) => ({
                    ...previous,
                    [feature]: event.target.value,
                  }));
                  setConditionalResult(null);
                }}
                sx={{ mb: 2 }}
              />
            ))}

            <Button
              variant="contained"
              onClick={loadConditional}
              disabled={loadingConditional}
              sx={{ mb: 3 }}
            >
              {loadingConditional
                ? "Loading..."
                : "Plot conditional distribution"}
            </Button>

            {loadingConditional && (
              <CircularProgress size={24} sx={{ ml: 2 }} />
            )}

            {conditionalResult && (
              <>
                <Typography variant="subtitle1" gutterBottom>
                  {conditionalResult.target ?? target} given{" "}
                  {Object.entries(
                    conditionalResult.given ?? {}
                  )
                    .map(
                      ([key, value]) => `${key} = ${value}`
                    )
                    .join(", ")}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                >
                  Observations used:{" "}
                  {conditionalResult.observations_used ?? "N/A"}
                </Typography>

                {renderGraph(
                  conditionalResult,
                  conditionalResult.target ?? target
                )}
              </>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Paper
        elevation={2}
        sx={{
          p: 3,
          mt: 4,
          border: "1px solid",
          borderColor: "rgba(148, 163, 184, 0.22)",
          borderRadius: 3,
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
        }}
      >
        <Typography variant="h5" gutterBottom>
          Parametric distributions from PRML
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Set the distribution hyperparameters and compare probability masses or
          densities. Dirichlet plots show each component's marginal density.
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth>
              <InputLabel id="distribution-family-label">Distribution family</InputLabel>
              <Select
                labelId="distribution-family-label"
                value={family}
                label="Distribution family"
                onChange={(event) => {
                  const nextFamily = event.target.value;
                  setFamily(nextFamily);
                  setModelParameters(familyDefaults[nextFamily]);
                  setModelCurve(null);
                }}
              >
                <MenuItem value="gaussian">Gaussian (univariate)</MenuItem>
                <MenuItem value="gamma">Gamma</MenuItem>
                <MenuItem value="beta">Beta</MenuItem>
                <MenuItem value="poisson">Poisson</MenuItem>
                <MenuItem value="binomial">Binomial</MenuItem>
                <MenuItem value="bernoulli">Bernoulli</MenuItem>
                <MenuItem value="dirichlet">Dirichlet (component marginals)</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          {familyParameters[family].map((parameter) => (
            <Grid key={parameter.key} size={{ xs: 12, sm: family === "dirichlet" ? 8 : 4 }}>
              <TextField
                fullWidth
                label={parameter.label}
                value={modelParameters[parameter.key] ?? ""}
                type={parameter.key === "alpha_values" ? "text" : "number"}
                onChange={(event) => setModelParameters((current) => ({
                  ...current,
                  [parameter.key]: event.target.value,
                }))}
                slotProps={parameter.key === "alpha_values" ? undefined : {
                  htmlInput: { min: parameter.key === "mu" ? undefined : 0, step: "any" },
                }}
              />
            </Grid>
          ))}
          <Grid size={{ xs: 12 }}>
            <Button variant="contained" onClick={loadParametricCurve} disabled={modelLoading}>
              {modelLoading ? "Calculating..." : "Plot distribution"}
            </Button>
          </Grid>
        </Grid>
        {modelError && <Alert severity="error" sx={{ mt: 2 }}>{modelError}</Alert>}
        {modelCurve && (
          <Box sx={{ width: "100%", height: 360, mt: 3 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={modelCurve.data} margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="x"
                  type={modelCurve.kind === "discrete" ? "category" : "number"}
                  label={{ value: family === "dirichlet" ? "Component probability θ" : "Value x", position: "insideBottom", offset: -18 }}
                />
                <YAxis label={{ value: modelCurve.kind === "discrete" ? "Probability mass" : "Density", angle: -90, position: "insideLeft" }} />
                <Tooltip />
                <Legend />
                {modelCurve.series.map((series, index) => (
                  <Line
                    key={series}
                    type="linear"
                    dataKey={series}
                    name={family === "dirichlet" ? `Component ${index + 1}` : series}
                    stroke={["#1976d2", "#d32f2f", "#2e7d32", "#ed6c02", "#7b1fa2"][index % 5]}
                    strokeWidth={2}
                    dot={modelCurve.kind === "discrete"}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Paper>
    </Box>
  );
}