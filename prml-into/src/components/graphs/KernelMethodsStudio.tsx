import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Options = {
  numeric_features: string[];
  categorical_targets: string[];
  numeric_targets: string[];
  default_features: string[];
  default_target: string | null;
  rows: number;
};

type Result = {
  method: string;
  kernel: string;
  task: string;
  features: string[];
  target: string;
  training_rows: number;
  test_rows: number;
  metrics: Record<string, number>;
  classes: string[];
  support_vector_count: number | null;
  support_vectors?: number[][];
  margin_plot?: {
    x_feature: string;
    y_feature: string;
    x_bounds: [number, number];
    y_bounds: [number, number];
    classes: string[];
    observations: Array<{ x: number; y: number; class_name: string }>;
    support_vectors: Array<{ x: number; y: number; class_name: string }>;
    lines: Array<{
      level: number;
      label: string;
      start: { x: number; y: number };
      end: { x: number; y: number };
    }>;
  } | null;
  parameters: Record<string, number | string>;
};

const CLASS_COLORS = ["#2563eb", "#f97316", "#16a34a", "#9333ea", "#0891b2"];

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Kernel-method request failed.");
  return payload as T;
}

export default function KernelMethodsStudio() {
  const [options, setOptions] = useState<Options | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [task, setTask] = useState<"regression" | "classification">("regression");
  const [method, setMethod] = useState("svr");
  const [kernel, setKernel] = useState("rbf");
  const [C, setC] = useState("1");
  const [gamma, setGamma] = useState("scale");
  const [degree, setDegree] = useState("3");
  const [coef0, setCoef0] = useState("0");
  const [epsilon, setEpsilon] = useState("0.1");
  const [bins, setBins] = useState("3");
  const [maxRows, setMaxRows] = useState("3000");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/kernel-methods/options")
      .then((response) => response.json())
      .then((payload: Options) => {
        setOptions(payload);
        setFeatures(payload.default_features);
        setTarget(payload.default_target || "");
      })
      .catch(() => setError("Could not load kernel-method options."));
  }, []);

  const targets = task === "classification"
    ? [...(options?.numeric_targets ?? []), ...(options?.categorical_targets ?? [])]
    : (options?.numeric_targets ?? []);

  async function train() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const trained = await postJson<Result>("/api/kernel-methods/train", {
        features,
        target,
        task,
        method,
        kernel,
        C: Number(C),
        gamma,
        degree: Number(degree),
        coef0: Number(coef0),
        epsilon: Number(epsilon),
        bins: Number(bins),
        max_rows: Number(maxRows),
      });
      setResult(trained);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Training failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1240,
        mx: "auto",
        px: { xs: 2, md: 4 },
        pt: { xs: 10, md: 12 },
        pb: 6,
      }}
    >
      <Typography
        variant="h3"
        gutterBottom
        sx={{ textAlign: "center", fontWeight: 800, letterSpacing: "-0.03em" }}
      >
        Kernel Methods Studio
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4, mx: "auto", maxWidth: 820, textAlign: "center" }}>
        Train support-vector, kernel-ridge, and Gaussian-process models on the retail dataset.
        Select input vectors and one target, then tune kernel geometry and regularization.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {options && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Card
              variant="outlined"
              sx={{ height: "100%", borderRadius: 3, boxShadow: "0 12px 32px rgba(15, 23, 42, 0.05)" }}
            >
              <CardContent>
                <Typography variant="h6" gutterBottom>Data and task</Typography>
                <Typography variant="caption" color="text.secondary">
                  Retail dataset: {options.rows} rows
                </Typography>
                <FormControl fullWidth sx={{ mt: 2 }}>
                  <InputLabel>Task</InputLabel>
                  <Select
                    value={task}
                    label="Task"
                    onChange={(event) => {
                      const nextTask = event.target.value as "regression" | "classification";
                      setTask(nextTask);
                      setMethod(nextTask === "classification" ? "svc" : "svr");
                    }}
                  >
                    <MenuItem value="regression">Regression</MenuItem>
                    <MenuItem value="classification">Classification</MenuItem>
                  </Select>
                </FormControl>
                <FormControl fullWidth sx={{ mt: 2 }}>
                  <InputLabel>Input vectors</InputLabel>
                  <Select
                    multiple
                    value={features}
                    input={<OutlinedInput label="Input vectors" />}
                    onChange={(event) => setFeatures(typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value)}
                  >
                    {options.numeric_features.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                  </Select>
                </FormControl>
                <FormControl fullWidth sx={{ mt: 2 }}>
                  <InputLabel>Target</InputLabel>
                  <Select value={target} label="Target" onChange={(event) => setTarget(event.target.value)}>
                    {targets.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                  </Select>
                </FormControl>
                {task === "classification" && (
                  <TextField fullWidth label="Quantile bins for numeric targets" value={bins} onChange={(event) => setBins(event.target.value)} sx={{ mt: 2 }} />
                )}
                <TextField fullWidth label="Maximum rows" value={maxRows} onChange={(event) => setMaxRows(event.target.value)} sx={{ mt: 2 }} />
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card
              variant="outlined"
              sx={{ height: "100%", borderRadius: 3, boxShadow: "0 12px 32px rgba(15, 23, 42, 0.05)" }}
            >
              <CardContent>
                <Typography variant="h6" gutterBottom>Kernel method and parameters</Typography>
                <FormControl fullWidth>
                  <InputLabel>Method</InputLabel>
                  <Select value={method} label="Method" onChange={(event) => setMethod(event.target.value)}>
                    {task === "regression" ? (
                      [
                        <MenuItem key="svr" value="svr">Support Vector Regression (SVR)</MenuItem>,
                        <MenuItem key="kernel_ridge" value="kernel_ridge">Kernel Ridge Regression</MenuItem>,
                        <MenuItem key="gaussian_process" value="gaussian_process">Gaussian Process Regression</MenuItem>,
                      ]
                    ) : (
                      [
                        <MenuItem key="svc" value="svc">Support Vector Classification (SVC)</MenuItem>,
                        <MenuItem key="gaussian_process" value="gaussian_process">Gaussian Process Classification</MenuItem>,
                      ]
                    )}
                  </Select>
                </FormControl>
                <FormControl fullWidth sx={{ mt: 2 }} disabled={method === "gaussian_process"}>
                  <InputLabel>Kernel</InputLabel>
                  <Select value={kernel} label="Kernel" onChange={(event) => setKernel(event.target.value)}>
                    <MenuItem value="linear">Linear</MenuItem>
                    <MenuItem value="poly">Polynomial</MenuItem>
                    <MenuItem value="rbf">RBF / Gaussian</MenuItem>
                    <MenuItem value="sigmoid">Sigmoid</MenuItem>
                  </Select>
                </FormControl>
                <Grid container spacing={2} sx={{ mt: 0.5 }}>
                  <Grid size={{ xs: 6, sm: 3 }}><TextField fullWidth label="C / regularization" value={C} onChange={(event) => setC(event.target.value)} /></Grid>
                  <Grid size={{ xs: 6, sm: 3 }}><TextField fullWidth label="gamma" value={gamma} onChange={(event) => setGamma(event.target.value)} /></Grid>
                  <Grid size={{ xs: 6, sm: 3 }}><TextField fullWidth label="degree" value={degree} onChange={(event) => setDegree(event.target.value)} /></Grid>
                  <Grid size={{ xs: 6, sm: 3 }}><TextField fullWidth label="coef0" value={coef0} onChange={(event) => setCoef0(event.target.value)} /></Grid>
                </Grid>
                {task === "regression" && (
                  <TextField fullWidth label="SVR epsilon" value={epsilon} onChange={(event) => setEpsilon(event.target.value)} sx={{ mt: 2 }} />
                )}
                <Button fullWidth variant="contained" sx={{ mt: 2 }} disabled={loading || !features.length || !target} onClick={train}>
                  {loading ? "Training..." : "Train kernel method"}
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
      {result && (
        <Card
          variant="outlined"
          sx={{ mt: 3, borderRadius: 3, boxShadow: "0 14px 36px rgba(15, 23, 42, 0.06)" }}
        >
          <CardContent>
            <Typography variant="h5" gutterBottom>Result</Typography>
            <Typography>
              {result.method} · {result.kernel} · {result.training_rows} training rows · {result.test_rows} test rows
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap" }}>
              {Object.entries(result.metrics).map(([name, value]) => (
                <Card key={name} variant="outlined" sx={{ p: 1.5, minWidth: 130 }}>
                  <Typography variant="caption">{name}</Typography>
                  <Typography variant="h6">{Number(value).toFixed(4)}</Typography>
                </Card>
              ))}
            </Stack>
            {result.support_vector_count !== null && (
              <Typography sx={{ mt: 2 }}>Support vectors: {result.support_vector_count}</Typography>
            )}
            {result.margin_plot ? (
              <Box sx={{ height: { xs: 360, md: 440 }, mt: 3 }}>
                <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 700 }}>
                  Linear SVM decision boundary and margins
                </Typography>
                <ResponsiveContainer width="100%" height="82%">
                  <ScatterChart margin={{ top: 16, right: 24, bottom: 30, left: 18 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="x"
                      name={result.margin_plot.x_feature}
                      type="number"
                      domain={result.margin_plot.x_bounds}
                      label={{ value: result.margin_plot.x_feature, position: "insideBottom", offset: -18 }}
                    />
                    <YAxis
                      dataKey="y"
                      name={result.margin_plot.y_feature}
                      type="number"
                      domain={result.margin_plot.y_bounds}
                      label={{ value: result.margin_plot.y_feature, angle: -90, position: "insideLeft" }}
                    />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                    {result.margin_plot.classes.map((className, index) => (
                      <Scatter
                        key={className}
                        name={className}
                        data={result.margin_plot?.observations.filter((point) => point.class_name === className) ?? []}
                        fill={CLASS_COLORS[index % CLASS_COLORS.length]}
                        fillOpacity={0.55}
                      />
                    ))}
                    {result.margin_plot.lines.map((line) => (
                      <ReferenceLine
                        key={line.level}
                        segment={[line.start, line.end]}
                        stroke={line.level === 0 ? "#0f172a" : "#dc2626"}
                        strokeWidth={line.level === 0 ? 2.5 : 1.8}
                        strokeDasharray={line.level === 0 ? undefined : "7 5"}
                      />
                    ))}
                    <Scatter
                      name="Support vectors"
                      data={result.margin_plot.support_vectors}
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      shape="diamond"
                    />
                  </ScatterChart>
                </ResponsiveContainer>
                <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                  {result.margin_plot.classes.map((className, index) => (
                    <Stack key={className} direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: CLASS_COLORS[index % CLASS_COLORS.length] }} />
                      <Typography variant="caption">{className}</Typography>
                    </Stack>
                  ))}
                  <Typography variant="caption" color="text.secondary">
                    Support vectors (red diamonds); solid: boundary; dashed: margins
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
                  Margin lines are decision-function levels -1 and +1; the axes show the original feature values.
                </Typography>
              </Box>
            ) : result.support_vectors?.length && features.length >= 2 ? (
              <Box sx={{ height: 320, mt: 2 }}>
                <Typography variant="subtitle1" gutterBottom>
                  Support vectors in the first two selected input dimensions
                </Typography>
                <ResponsiveContainer width="100%" height="90%">
                  <ScatterChart>
                    <CartesianGrid />
                    <XAxis dataKey="x" name={features[0]} type="number" />
                    <YAxis dataKey="y" name={features[1]} type="number" />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                    <Scatter
                      name="Support vectors"
                      data={result.support_vectors.map((vector) => ({ x: vector[0], y: vector[1] }))}
                      fill="#4f46e5"
                      shape="diamond"
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </Box>
            ) : null}
            {result.task === "classification" && result.method === "svc" && !result.margin_plot && (
              <Alert severity="info" sx={{ mt: 2 }}>
                To show a 2D decision boundary and margin lines, choose exactly two input vectors, a binary target, and the Linear kernel.
              </Alert>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
              Inputs: {result.features.join(", ")} · Target: {result.target}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
