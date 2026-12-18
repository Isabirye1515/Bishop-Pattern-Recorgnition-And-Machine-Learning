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
  parameters: Record<string, number | string>;
};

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
    <Box sx={{ p: 3, pt: 10, maxWidth: 1180, mx: "auto" }}>
      <Typography variant="h3" gutterBottom>Kernel Methods Studio</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Train support-vector, kernel-ridge, and Gaussian-process models on the retail dataset.
        Select input vectors and one target, then tune kernel geometry and regularization.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {options && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Card variant="outlined">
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
            <Card variant="outlined">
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
        <Card variant="outlined" sx={{ mt: 2 }}>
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
            {result.support_vectors?.length && features.length >= 2 ? (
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
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </Box>
            ) : null}
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
              Inputs: {result.features.join(", ")} · Target: {result.target}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
