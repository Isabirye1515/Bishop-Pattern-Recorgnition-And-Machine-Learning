import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";

interface SavedModel {
  model_id: string;
  name: string;
  type: string;
  variables: string[];
}

interface ModelVariable {
  name: string;
  states: string[];
}

interface SavedModelSpec {
  name: string;
  type: string;
  variables: ModelVariable[];
}

interface InferenceResult {
  query: string;
  method: string;
  states: string[];
  probabilities: number[];
  iterations?: number;
  converged?: boolean;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body: unknown = await response.json();
  if (!response.ok) {
    const error = body as { error?: unknown };
    throw new Error(
      typeof error.error === "string" ? error.error : `Request failed (${response.status}).`,
    );
  }
  return body as T;
}

async function postJson<T>(url: string, value: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const error = body as { error?: unknown };
    throw new Error(
      typeof error.error === "string" ? error.error : `Request failed (${response.status}).`,
    );
  }
  return body as T;
}

export default function GraphicalModelTestPage() {
  const [models, setModels] = useState<SavedModel[]>([]);
  const [modelId, setModelId] = useState("");
  const [model, setModel] = useState<SavedModelSpec | null>(null);
  const [query, setQuery] = useState("");
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [method, setMethod] = useState("exact");
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadedModelId, setLoadedModelId] = useState("");
  const loadingModel = Boolean(modelId && loadedModelId !== modelId);

  useEffect(() => {
    let active = true;
    getJson<{ models: SavedModel[] }>("/api/graphical-models/models")
      .then(({ models: saved }) => {
        if (!active) return;
        setModels(saved);
        setModelId(saved[0]?.model_id ?? "");
        if (saved.length === 0) setError("No saved graphical models yet. Export one from the studio.");
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load saved models.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!modelId) return;
    let active = true;
    getJson<{ model: SavedModelSpec }>(
      `/api/graphical-models/models/${encodeURIComponent(modelId)}`,
    )
      .then(({ model: loaded }) => {
        if (!active) return;
        setModel(loaded);
        setLoadedModelId(modelId);
        setQuery(loaded.variables[0]?.name ?? "");
        setEvidence({});
        setError("");
      })
      .catch((caught: unknown) => {
        if (active) {
          setLoadedModelId(modelId);
          setError(caught instanceof Error ? caught.message : "Could not load this model.");
        }
      });
    return () => {
      active = false;
    };
  }, [modelId]);

  const infer = async () => {
    if (!model || !modelId) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await postJson<InferenceResult>(
        `/api/graphical-models/models/${encodeURIComponent(modelId)}/infer`,
        {
          query,
          evidence: Object.fromEntries(
            Object.entries(evidence).filter(([, state]) => state !== ""),
          ),
          method,
        },
      );
      setResult(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Saved-model inference failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 1050, mx: "auto", px: 2, py: 10 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h3" gutterBottom>Test a saved graphical model</Typography>
          <Typography color="text.secondary">
            Select any states as evidence and compute the posterior marginal of a query variable.
          </Typography>
        </Box>
        <Button component={Link} to="/graphical-models" variant="outlined">
          Return to studio
        </Button>
      </Stack>

      {(loading || loadingModel) && <LinearProgress sx={{ mt: 2 }} />}
      {error && <Alert severity={models.length ? "error" : "info"} sx={{ mt: 2 }}>{error}</Alert>}
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper sx={{ p: 2.5 }}>
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel id="saved-graph-model-label">Saved model</InputLabel>
              <Select
                labelId="saved-graph-model-label"
                label="Saved model"
                value={modelId}
                onChange={(event) => {
                  setModelId(event.target.value);
                  setResult(null);
                  setError("");
                }}
              >
                {models.map((saved) => (
                  <MenuItem key={saved.model_id} value={saved.model_id}>
                    {saved.name} · {saved.type.replaceAll("_", " ")}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {model && (
              <>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Model variables: {model.variables.map((variable) => variable.name).join(", ")}
                </Typography>
                <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                  <InputLabel id="saved-query-variable-label">Query variable</InputLabel>
                  <Select
                    labelId="saved-query-variable-label"
                    label="Query variable"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  >
                    {model.variables.map(({ name }) => (
                      <MenuItem key={name} value={name}>{name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Stack spacing={1}>
                  {model.variables.filter(({ name }) => name !== query).map((variable) => (
                    <FormControl fullWidth size="small" key={variable.name}>
                      <InputLabel id={`saved-evidence-${variable.name}`}>
                        Evidence · {variable.name}
                      </InputLabel>
                      <Select
                        labelId={`saved-evidence-${variable.name}`}
                        label={`Evidence · ${variable.name}`}
                        value={evidence[variable.name] ?? ""}
                        onChange={(event) => setEvidence((current) => ({
                          ...current,
                          [variable.name]: event.target.value,
                        }))}
                      >
                        <MenuItem value="">Unobserved</MenuItem>
                        {variable.states.map((state) => (
                          <MenuItem key={state} value={state}>{state}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  ))}
                </Stack>
                <FormControl fullWidth size="small" sx={{ mt: 1.5 }}>
                  <InputLabel id="saved-inference-method-label">Inference</InputLabel>
                  <Select
                    labelId="saved-inference-method-label"
                    label="Inference"
                    value={method}
                    onChange={(event) => setMethod(event.target.value)}
                  >
                    <MenuItem value="exact">Exact variable elimination</MenuItem>
                    <MenuItem value="belief_propagation">Approximate belief propagation</MenuItem>
                  </Select>
                </FormControl>
                <Button
                  fullWidth
                  variant="contained"
                  disabled={loading || loadingModel || !query}
                  onClick={infer}
                  sx={{ mt: 2 }}
                >
                  Predict posterior marginal
                </Button>
              </>
            )}
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper sx={{ p: 2.5, minHeight: 240 }}>
            <Typography variant="h6" gutterBottom>Inference result</Typography>
            {result ? (
              <>
                <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
                  {result.method === "exact" ? "Exact inference" : "Belief propagation"}
                  {result.iterations ? ` · ${result.iterations} iterations` : ""}
                  {result.converged === false ? " · did not converge within the iteration limit" : ""}
                </Typography>
                {result.states.map((state, index) => {
                  const probability = result.probabilities[index];
                  return (
                    <Box key={state} sx={{ mb: 2 }}>
                      <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                        <Typography>{state}</Typography>
                        <Typography sx={{ fontWeight: 700 }}>{(probability * 100).toFixed(3)}%</Typography>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={probability * 100}
                        aria-label={`${state} probability`}
                        sx={{ height: 10, borderRadius: 5, mt: 0.75 }}
                      />
                    </Box>
                  );
                })}
              </>
            ) : (
              <Typography color="text.secondary">
                Choose evidence on the left to update the probability distribution.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
