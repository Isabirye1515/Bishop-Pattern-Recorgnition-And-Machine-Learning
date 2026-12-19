import { useMemo, useState } from "react";

import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Switch,
  FormControlLabel,
  TextField,
} from "@mui/material";

import {
  ComposedChart,
  Line,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface Point {
  x: number;
  price: number;
}


interface PolynomialResult {
  feature?: string;
  features?: string[];
  degree: number;
  coefficients: number[];
  feature_names?: string[];
  intercept?: number;
  slice_value?: number;
  fixed_values?: Record<string, number>;
  n?: number;

  // Individual observations
  points: Point[];

  // Average price for each X value
  averagePoints?: Point[];

  // Smooth polynomial curve
  curvePoints: Point[];
}


const features = [
  {
    value: "Rooms",
    label: "Rooms",
  },
  {
    value: "Distance",
    label: "Distance",
  },
  {
    value: "Bedroom2",
    label: "Bedrooms",
  },
  {
    value: "Bathroom",
    label: "Bathrooms",
  },
  {
    value: "Car",
    label: "Car spaces",
  },
  {
    value: "Landsize",
    label: "Land size",
  },
  {
    value: "BuildingArea",
    label: "Building area",
  },
  {
    value: "YearBuilt",
    label: "Year built",
  },
];

const featureDefaults: Record<string, string> = {
  Rooms: "3",
  Distance: "10",
  Bedroom2: "3",
  Bathroom: "2",
  Car: "1",
  Landsize: "200",
  BuildingArea: "100",
  YearBuilt: "1990",
};

const formatPolynomial = (
  coefficients: number[]
): string => {
  if (
    !coefficients ||
    coefficients.length === 0
  ) {
    return "";
  }

  const degree = coefficients.length - 1;

  return coefficients
    .map((coefficient, index) => {
      const power = degree - index;

      const value =
        Math.abs(coefficient).toFixed(4);

      let term: string;

      if (power === 0) {
        term = value;
      } else if (power === 1) {
        term = `${value}x`;
      } else {
        term = `${value}x^${power}`;
      }

      if (index === 0) {
        return coefficient < 0
          ? `-${term}`
          : term;
      }

      return coefficient < 0
        ? `- ${term}`
        : `+ ${term}`;
    })
    .join(" ");
};


const PolynomialFitPage = () => {
  const [multivariate, setMultivariate] = useState(false);
  const [feature, setFeature] =
    useState("Rooms");
  const [inputFeatures, setInputFeatures] = useState(["Distance"]);
  const [fixedValues, setFixedValues] = useState<Record<string, string>>({
    Distance: featureDefaults.Distance,
  });

  const [degree, setDegree] =
    useState(1);

  const [result, setResult] =
    useState<PolynomialResult | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const originalPoints = useMemo(() => {
    if (!result) {
      return [];
    }

    return [...result.points].sort(
      (a, b) => a.x - b.x
    );
  }, [result]);


  const averagePoints = useMemo(() => {
    if (!result) {
      return [];
    }

    return [...(result.averagePoints ?? [])].sort(
      (a, b) => a.x - b.x
    );
  }, [result]);


  const handleFit = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ degree: String(degree) });
      let endpoint: string;
      if (multivariate) {
        if (inputFeatures.length < 1 || inputFeatures.length > 4) {
          throw new Error("Choose between one and four additional input features.");
        }
        const fixed: Record<string, number> = {};
        for (const inputFeature of inputFeatures) {
          const rawValue = fixedValues[inputFeature]?.trim();
          const value = Number(rawValue);
          if (!rawValue || !Number.isFinite(value)) {
            throw new Error(`Enter a valid fixed value for ${inputFeature}.`);
          }
          fixed[inputFeature] = value;
        }
        params.set("features", [feature, ...inputFeatures].join(","));
        params.set("fixed_values", JSON.stringify(fixed));
        endpoint = `/api/polynomial-fit/multivariate?${params}`;
      } else {
        params.set("feature", feature);
        endpoint = `/api/polynomial-fit?${params}`;
      }

      const response = await fetch(endpoint);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "Polynomial fitting failed.",
        );
      }
      setResult(payload as PolynomialResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fit polynomial.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <Box
      sx={{
        width: "100%",
        p: { xs: 2, md: 4 },
        pt: { xs: 11, md: 12 },
        pb: 6,
        maxWidth: 1320,
        mx: "auto",
      }}
    >


      <Typography
        variant="h4"
        gutterBottom
        sx={{ textAlign: "center", fontWeight: 800, letterSpacing: "-0.03em" }}
      >
        Polynomial Curve Fitting
      </Typography>


      <Typography
        variant="body1"
        color="text.secondary"
        sx={{ mb: 4, mx: "auto", maxWidth: 820, textAlign: "center" }}
      >
        Fit univariate curves or multivariate polynomials with up to five input
        features. The multivariate view plots one selected feature while holding
        the other inputs at the values you provide.
      </Typography>


      <Paper
        elevation={2}
        sx={{
          p: 3,
          mb: 3,
          border: "1px solid",
          borderColor: "rgba(148, 163, 184, 0.22)",
          borderRadius: 3,
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
        }}
      >

        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >

          <FormControlLabel
            control={
              <Switch
                checked={multivariate}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  setMultivariate(enabled);
                  if (enabled) setDegree((current) => Math.min(current, 5));
                  setResult(null);
                }}
              />
            }
            label={multivariate ? `${inputFeatures.length + 1} input features` : "One input feature"}
          />

          {/* Feature */}

          <FormControl
            sx={{ minWidth: 220 }}
          >

            <InputLabel id="feature-label">
              X-axis Feature
            </InputLabel>

            <Select
              labelId="feature-label"
              value={feature}
              label="X-axis Feature"
              onChange={(event) => {
                const nextFeature = event.target.value;
                setFeature(nextFeature);
                let nextInputs = inputFeatures.filter((item) => item !== nextFeature);
                if (multivariate && nextInputs.length === 0) {
                  nextInputs = [features.find((item) => item.value !== nextFeature)?.value ?? "Distance"];
                }
                setInputFeatures(nextInputs);
                setFixedValues((current) => Object.fromEntries(
                  nextInputs.map((item) => [item, current[item] ?? featureDefaults[item] ?? "0"]),
                ));
                setResult(null);
              }}
            >

              {features.map((item) => (
                <MenuItem
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </MenuItem>
              ))}

            </Select>

          </FormControl>

          {multivariate && (
            <>
              <FormControl sx={{ minWidth: 220 }}>
                <InputLabel id="input-features-label">Additional input features</InputLabel>
                <Select
                  labelId="input-features-label"
                  multiple
                  value={inputFeatures}
                  label="Additional input features"
                  renderValue={(selected) => selected.join(", ")}
                  onChange={(event) => {
                    const selected = event.target.value as string[];
                    if (selected.length < 1 || selected.length > 4) {
                      setError("Select between one and four additional input features.");
                      return;
                    }
                    setInputFeatures(selected);
                    setFixedValues((current) => Object.fromEntries(
                      selected.map((item) => [item, current[item] ?? featureDefaults[item] ?? "0"]),
                    ));
                    setError(null);
                    setResult(null);
                  }}
                >
                  {features
                    .filter((item) => item.value !== feature)
                    .map((item) => (
                      <MenuItem key={item.value} value={item.value}>
                        {item.label}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
              {inputFeatures.map((inputFeature) => (
                <TextField
                  key={inputFeature}
                  label={`${inputFeature} held constant`}
                  type="number"
                  value={fixedValues[inputFeature] ?? ""}
                  onChange={(event) => {
                    setFixedValues((current) => ({
                      ...current,
                      [inputFeature]: event.target.value,
                    }));
                    setResult(null);
                  }}
                  sx={{ minWidth: 190 }}
                  helperText="Value used for this input when plotting the curve"
                />
              ))}
            </>
          )}


          <FormControl
            sx={{ minWidth: 170 }}
          >

            <InputLabel id="degree-label">
              Polynomial Degree
            </InputLabel>

            <Select
              labelId="degree-label"
              value={degree}
              label="Polynomial Degree"
              onChange={(event) =>
                setDegree(
                  Number(event.target.value)
                )
              }
            >

              {Array.from({ length: multivariate ? 5 : 10 }, (_, index) => index + 1).map(
                (value) => (
                  <MenuItem
                    key={value}
                    value={value}
                  >
                    Degree {value}
                  </MenuItem>
                )
              )}

            </Select>

          </FormControl>


          <Button
            variant="contained"
            onClick={handleFit}
            disabled={loading}
            sx={{
              height: 56,
            }}
          >

            {loading ? (
              <CircularProgress
                size={24}
                color="inherit"
              />
            ) : (
              "Fit Polynomial"
            )}

          </Button>

        </Box>

      </Paper>


      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
        >
          {error}
        </Alert>
      )}


      {result && (
        <>


          <Paper
            elevation={2}
            sx={{
              p: 3,
              mb: 3,
            }}
          >

            <Typography
              variant="h6"
              gutterBottom
            >
              Polynomial Model
            </Typography>


            <Typography
              sx={{
                fontFamily: "monospace",
                fontSize: "1.1rem",
              }}
            >
              {result.feature_names ? (
                <>
                  Price = {result.intercept?.toFixed(3)}
                  {result.coefficients.map((coefficient, index) =>
                    ` ${coefficient < 0 ? "-" : "+"} ${Math.abs(coefficient).toFixed(3)}·${result.feature_names?.[index]}`,
                  ).join("")}
                </>
              ) : (
                <>Price = {formatPolynomial(result.coefficients)}</>
              )}
            </Typography>


            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 1 }}
            >
              Features: {result.features?.join(" and ") ?? result.feature}
              {result.fixed_values && `; fixed inputs: ${Object.entries(result.fixed_values)
                .map(([name, value]) => `${name} = ${value}`)
                .join(", ")}`}
              {"  |  "}
              Degree: {result.degree}
            </Typography>
            {result.features && (
              <Typography variant="caption" color="text.secondary">
                z(feature) = (feature − training mean) / training standard deviation.
              </Typography>
            )}

          </Paper>


          <Paper
            elevation={2}
            sx={{
              p: 3,
              mb: 3,
            }}
          >

            <Typography
              variant="h6"
              gutterBottom
            >
              What the graph shows
            </Typography>


            <Typography
              variant="body2"
              sx={{ mb: 1 }}
            >
              <strong>Observed data:</strong>{" "}
              Each point represents a house. For the two-input model,
              observations are shown alongside a slice of the fitted surface.
            </Typography>


            <Typography
              variant="body2"
              sx={{ mb: 1 }}
            >
              <strong>Polynomial fit:</strong>{" "}
              In multivariate mode, the curve holds the second feature at your
              selected value. Coefficients use the displayed polynomial basis.
            </Typography>


            <Typography
              variant="body2"
            >
              {result.n ? `Complete observations used: ${result.n}.` : ""}
            </Typography>

          </Paper>


          <Paper
            elevation={2}
            sx={{
              p: 3,
            }}
          >

            <Typography
              variant="h6"
              gutterBottom
            >
              Data and Polynomial Model
            </Typography>


            <Box
              sx={{
                width: "100%",
                height: 600,
              }}
            >

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <ComposedChart
                  margin={{
                    top: 20,
                    right: 30,
                    left: 50,
                    bottom: 50,
                  }}
                >

                  <CartesianGrid
                    strokeDasharray="3 3"
                  />


                  <XAxis
                    type="number"
                    dataKey="x"
                    domain={[
                      "auto",
                      "auto",
                    ]}
                    label={{
                      value:
                        result.feature,
                      position:
                        "insideBottom",
                      offset: -25,
                    }}
                  />


                  <YAxis
                    type="number"
                    dataKey="price"
                    domain={[
                      "auto",
                      "auto",
                    ]}
                    label={{
                      value: "Price",
                      angle: -90,
                      position:
                        "insideLeft",
                    }}
                  />


                  <Tooltip />


                  <Legend />


                  <Scatter
                    name="Individual Observations"
                    data={originalPoints}
                  />

                  {!multivariate && <Line
                    name="Average Price"
                    data={averagePoints}
                    dataKey="price"
                    type="linear"
                    dot={{
                      r: 5,
                    }}
                    activeDot={{
                      r: 7,
                    }}
                    strokeWidth={2}
                  />}

                  <Line
                    name={`Polynomial Fit (Degree ${result.degree})`}
                    data={
                      result.curvePoints
                    }
                    dataKey="price"
                    type="monotone"
                    dot={false}
                    activeDot={false}
                    strokeWidth={3}
                  />

                </ComposedChart>

              </ResponsiveContainer>

            </Box>

          </Paper>

        </>
      )}

    </Box>
  );
};


export default PolynomialFitPage;
