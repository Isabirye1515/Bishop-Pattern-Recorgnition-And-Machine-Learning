import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import TutorChat from "../TutorChat";
import GraphicalModelsRetailPanel from "./GraphicalModelsRetailPanel";

interface Variable {
  name: string;
  states: string[];
}

interface Factor {
  variables: string[];
  values: unknown;
}

interface GraphSpec {
  name: string;
  type: "bayesian_network" | "markov_random_field" | "factor_graph";
  variables: Variable[];
  edges: string[][];
  factors: Factor[];
}

interface InferenceResult {
  method: string;
  query: string;
  states: string[];
  probabilities: number[];
  iterations?: number;
  converged?: boolean;
  d_separated?: boolean;
  message_trace?: Array<{
    iteration: number;
    factor_to_variable: Record<string, Array<number | null>>;
    variable_to_factor: Record<string, Array<number | null>>;
  }>;
}

interface MaxSumResult {
  query: string;
  states: string[];
  best_state: string;
  max_marginal_log_scores: Array<number | null>;
  iterations: number;
  converged: boolean;
  message_trace?: Array<{
    iteration: number;
    factor_to_variable: Record<string, Array<number | null>>;
    variable_to_factor: Record<string, Array<number | null>>;
  }>;
}

const MODEL_TYPE_LABELS: Record<GraphSpec["type"], string> = {
  bayesian_network: "Bayesian network",
  markov_random_field: "Markov random field",
  factor_graph: "Factor graph",
};

async function postJson<T>(url: string, value: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof result.error === "string" ? result.error : `Request failed (${response.status}).`,
    );
  }
  return result as T;
}

function parseModel(text: string): GraphSpec | null {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) return null;
    const candidate = value as Partial<GraphSpec>;
    const validTypes: GraphSpec["type"][] = [
      "bayesian_network",
      "markov_random_field",
      "factor_graph",
    ];
    const validVariables = Array.isArray(candidate.variables)
      && candidate.variables.every((variable) =>
        typeof variable === "object"
        && variable !== null
        && typeof variable.name === "string"
        && Array.isArray(variable.states)
        && variable.states.every((state) => typeof state === "string"),
      );
    const validEdges = Array.isArray(candidate.edges)
      && candidate.edges.every((edge) =>
        Array.isArray(edge)
        && edge.length === 2
        && edge.every((node) => typeof node === "string"),
      );
    const validFactors = Array.isArray(candidate.factors)
      && candidate.factors.every((factor) =>
        typeof factor === "object"
        && factor !== null
        && Array.isArray(factor.variables)
        && factor.variables.every((name) => typeof name === "string"),
      );
    if (
      typeof candidate.name === "string"
      && validTypes.includes(candidate.type as GraphSpec["type"])
      && validVariables
      && validEdges
      && validFactors
    ) {
      return candidate as GraphSpec;
    }
  } catch {
    return null;
  }
  return null;
}

function enumerateRecords(variables: Variable[], limit = 32): Record<string, string>[] {
  let rows: Record<string, string>[] = [{}];
  for (const variable of variables) {
    rows = rows.flatMap((row) =>
      variable.states.map((state) => ({ ...row, [variable.name]: state })),
    );
    rows = rows.slice(0, limit);
  }
  return rows;
}

export default function GraphicalModelsStudio() {
  const [examples, setExamples] = useState<Record<string, GraphSpec>>({});
  const [modelText, setModelText] = useState("");
  const [selectedExample, setSelectedExample] = useState("");
  const [validationMessage, setValidationMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [method, setMethod] = useState("exact");
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [maxSumResult, setMaxSumResult] = useState<MaxSumResult | null>(null);
  const [partition, setPartition] = useState<number | null>(null);
  const [firstNode, setFirstNode] = useState("");
  const [secondNode, setSecondNode] = useState("");
  const [conditionedText, setConditionedText] = useState("");
  const [trainingRows, setTrainingRows] = useState("[]");
  const [smoothing, setSmoothing] = useState(1);
  const [busy, setBusy] = useState(false);
  const [savedModelId, setSavedModelId] = useState("");
  const [tutorOpen, setTutorOpen] = useState(false);
  const model = useMemo(() => parseModel(modelText), [modelText]);
  const modelType = model?.type ?? "bayesian_network";

  useEffect(() => {
    let active = true;
    fetch("/api/graphical-models/examples")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || `Request failed (${response.status}).`);
        }
        return body.examples as Record<string, GraphSpec>;
      })
      .then((loaded) => {
        if (!active) return;
        setExamples(loaded);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load model examples.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const chooseExample = (key: string) => {
    const example = examples[key];
    if (!example) return;
    setSelectedExample(key);
    setModelText(JSON.stringify(example, null, 2));
    setQuery(example.variables[0]?.name ?? "");
    setFirstNode(example.variables[0]?.name ?? "");
    setSecondNode(example.variables[1]?.name ?? example.variables[0]?.name ?? "");
    setEvidence({});
    setResult(null);
    setMaxSumResult(null);
    setPartition(null);
    setValidationMessage("");
    setSavedModelId("");
    setError("");
  };

  const updateModelText = (text: string) => {
    setModelText(text);
    setSelectedExample("");
    setResult(null);
    setMaxSumResult(null);
    setPartition(null);
    setValidationMessage("");
    const updated = parseModel(text);
    if (!updated) return;
    setQuery((current) =>
      updated.variables.some((variable) => variable.name === current)
        ? current
        : updated.variables[0]?.name ?? "",
    );
    setFirstNode((current) =>
      updated.variables.some((variable) => variable.name === current)
        ? current
        : updated.variables[0]?.name ?? "",
    );
    setSecondNode((current) =>
      updated.variables.some((variable) => variable.name === current)
        ? current
        : updated.variables[1]?.name ?? updated.variables[0]?.name ?? "",
    );
    setEvidence((current) => Object.fromEntries(
      Object.entries(current).filter(([name, state]) =>
        updated.variables.some(
          (variable) => variable.name === name && variable.states.includes(state),
        ),
      ),
    ));
  };

  const validate = async () => {
    setBusy(true);
    setError("");
    setValidationMessage("");
    try {
      const spec: unknown = JSON.parse(modelText);
      const response = await postJson<{ valid: boolean; factor_count: number }>(
        "/api/graphical-models/validate",
        spec,
      );
      setValidationMessage(
        `Valid ${modelType.replaceAll("_", " ")} with ${response.factor_count} factor(s).`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not validate this model.");
    } finally {
      setBusy(false);
    }
  };

  const infer = async () => {
    if (!model) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const dSeparation = model.type === "bayesian_network"
        ? {
            first: firstNode,
            second: secondNode,
            conditioned: conditionedText
              .split(",")
              .map((node) => node.trim())
              .filter(Boolean),
          }
        : undefined;
      const response = await postJson<InferenceResult>("/api/graphical-models/infer", {
        model,
        query,
        evidence: Object.fromEntries(
          Object.entries(evidence).filter(([, state]) => state !== ""),
        ),
        method,
        trace: method === "belief_propagation",
        d_separation: dSeparation,
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Inference failed.");
    } finally {
      setBusy(false);
    }
  };

  const runMaxSum = async () => {
    if (!model || !query) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<MaxSumResult>("/api/graphical-models/max-sum", {
        model,
        query,
        evidence: Object.fromEntries(
          Object.entries(evidence).filter(([, state]) => state !== ""),
        ),
        trace: true,
      });
      setMaxSumResult(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Max-sum inference failed.");
    } finally {
      setBusy(false);
    }
  };

  const calculatePartition = async () => {
    if (!model) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<{ partition_function: number }>(
        "/api/graphical-models/partition",
        { model },
      );
      setPartition(response.partition_function);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Partition function failed.");
    } finally {
      setBusy(false);
    }
  };

  const learn = async () => {
    if (!model) return;
    setBusy(true);
    setError("");
    try {
      const records: unknown = JSON.parse(trainingRows);
      const response = await postJson<{ model: GraphSpec }>("/api/graphical-models/learn", {
        model: { ...model, factors: [] },
        records,
        smoothing,
      });
      setModelText(JSON.stringify(response.model, null, 2));
      setValidationMessage("Conditional probability tables learned from your observations.");
      setResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Parameter learning failed.");
    } finally {
      setBusy(false);
    }
  };

  const exportModel = async () => {
    if (!model) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<{ model_id: string }>("/api/graphical-models/export", {
        model,
      });
      setSavedModelId(response.model_id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Model export failed.");
    } finally {
      setBusy(false);
    }
  };

  const acceptRetailModel = useCallback((learnedModel: GraphSpec) => {
    setModelText(JSON.stringify(learnedModel, null, 2));
    setSelectedExample("");
    setQuery((current) =>
      learnedModel.variables.some((variable) => variable.name === current)
        ? current
        : learnedModel.variables[0]?.name ?? "",
    );
    setFirstNode(learnedModel.variables[0]?.name ?? "");
    setSecondNode(learnedModel.variables[1]?.name ?? learnedModel.variables[0]?.name ?? "");
    setEvidence({});
    setResult(null);
    setMaxSumResult(null);
    setPartition(null);
    setValidationMessage("The retail Bayesian network and its CPDs are now loaded in the graph editor.");
  }, []);

  const tutorContext = JSON.stringify({
    model_type: model?.type,
    model_name: model?.name,
    variables: model?.variables,
    edges: model?.edges,
    selected_query: query,
    evidence,
    inference_method: method,
    latest_inference: result,
  }).slice(0, 4000);

  return (
    <Box sx={{ maxWidth: 1250, mx: "auto", px: 2, py: 10 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h3" gutterBottom>Graphical Models Studio</Typography>
          <Typography color="text.secondary">
            Build and inspect Bayesian networks, Markov random fields, and factor graphs.
            Explore exact variable elimination, approximate message passing, and learned CPDs.
          </Typography>
        </Box>
        <Button component={Link} to="/graphical-models/test" variant="outlined">
          Test saved models
        </Button>
      </Stack>

      <GraphicalModelsRetailPanel
        model={model}
        query={query}
        evidence={evidence}
        onModelLearned={acceptRetailModel}
      />

      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Paper sx={{ p: 2.5 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
              <FormControl fullWidth size="small">
                <InputLabel id="graph-example-label">Starter model</InputLabel>
                <Select
                  labelId="graph-example-label"
                  label="Starter model"
                  value={selectedExample}
                  onChange={(event) => chooseExample(event.target.value)}
                >
                  {Object.entries(examples).map(([key, example]) => (
                    <MenuItem key={key} value={key}>{example.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl fullWidth size="small">
                <InputLabel id="graph-type-label">Representation</InputLabel>
                <Select
                  labelId="graph-type-label"
                  label="Representation"
                  value={modelType}
                  onChange={(event) => {
                    if (!model) return;
                    const next = { ...model, type: event.target.value as GraphSpec["type"] };
                    updateModelText(JSON.stringify(next, null, 2));
                  }}
                >
                  {Object.entries(MODEL_TYPE_LABELS).map(([value, label]) => (
                    <MenuItem key={value} value={value}>{label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
            <Typography variant="h6" gutterBottom>Model definition</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Edit the JSON to add variables, states, directed edges, and factor tables.
              Factor axes follow the order in each factor’s variables list.
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={15}
              maxRows={28}
              value={modelText}
              onChange={(event) => updateModelText(event.target.value)}
              slotProps={{ htmlInput: { "aria-label": "Graphical model JSON definition" } }}
              sx={{ "& textarea": { fontFamily: "monospace", fontSize: 13 } }}
            />
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap" }}>
              <Button variant="outlined" disabled={busy || !model} onClick={validate}>
                Validate model
              </Button>
              <Button variant="contained" disabled={busy || !model} onClick={exportModel}>
                Export model
              </Button>
              <Button onClick={() => setTutorOpen(true)}>Ask the tutor</Button>
            </Stack>
            {savedModelId && (
              <Alert severity="success" sx={{ mt: 2 }}>
                Saved as {savedModelId}. Open the saved-model tester to continue.
              </Alert>
            )}
            {validationMessage && <Alert severity="success" sx={{ mt: 2 }}>{validationMessage}</Alert>}
            {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper sx={{ p: 2.5, mb: 2 }}>
            <Typography variant="h6" gutterBottom>Graph view</Typography>
            {model ? (
              <>
                <Typography color="text.secondary" variant="body2" sx={{ mb: 1.5 }}>
                  {MODEL_TYPE_LABELS[model.type]} · {model.variables.length} variables · {model.factors.length} factors
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                  {model.variables.map((variable) => (
                    <Paper key={variable.name} variant="outlined" sx={{ px: 1.5, py: 1, minWidth: 100 }}>
                      <Typography sx={{ fontWeight: 700 }}>{variable.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {variable.states.join(" · ")}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
                {model.type === "bayesian_network" ? (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2">Directed dependencies</Typography>
                    {model.edges.length ? model.edges.map(([parent, child], index) => (
                      <Chip key={`${parent}-${child}-${index}`} sx={{ mr: 0.75, mt: 0.75 }} label={`${parent} → ${child}`} />
                    )) : <Typography variant="body2" color="text.secondary">No directed edges: all variables are roots.</Typography>}
                  </Box>
                ) : (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2">Factor connections</Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      ψ(x) = (1 / Z) ∏ᵢ φᵢ(xᵢ)
                    </Typography>
                    {model.factors.map((factor, index) => (
                      <Typography key={`${factor.variables.join("-")}-${index}`} variant="body2" sx={{ mt: 0.5 }}>
                        ◇ φ{index + 1} ↔ {factor.variables.join(" — ")}
                      </Typography>
                    ))}
                  </Box>
                )}
                {model.type === "bayesian_network" && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2">
                      Factorization: P(X) = ∏ᵢ P(Xᵢ | Parents(Xᵢ))
                    </Typography>
                    {model.factors.map((factor, index) => (
                      <Box component="details" key={`${factor.variables.join("-")}-${index}`} sx={{ mt: 0.5 }}>
                        <Box component="summary" sx={{ cursor: "pointer", typography: "body2" }}>
                          CPD for {factor.variables[factor.variables.length - 1]} · {factor.variables.join(", ")}
                        </Box>
                        <Box
                          component="pre"
                          sx={{
                            overflowX: "auto",
                            p: 1,
                            bgcolor: "action.hover",
                            borderRadius: 1,
                            fontSize: 12,
                          }}
                        >
                          {JSON.stringify(factor.values, null, 2)}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </>
            ) : (
              <Alert severity="warning">Enter valid JSON with a variables list to preview the graph.</Alert>
            )}
          </Paper>

          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" gutterBottom>Ask a marginal query</Typography>
            {model && (
              <>
                <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                  <InputLabel id="query-variable-label">Query variable</InputLabel>
                  <Select
                    labelId="query-variable-label"
                    label="Query variable"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  >
                    {model.variables.map((variable) => (
                      <MenuItem key={variable.name} value={variable.name}>{variable.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Stack spacing={1}>
                  {model.variables.filter((variable) => variable.name !== query).map((variable) => (
                    <FormControl fullWidth size="small" key={variable.name}>
                      <InputLabel id={`evidence-${variable.name}`}>{variable.name} evidence</InputLabel>
                      <Select
                        labelId={`evidence-${variable.name}`}
                        label={`${variable.name} evidence`}
                        value={evidence[variable.name] ?? ""}
                        onChange={(event) => setEvidence((current) => ({
                          ...current,
                          [variable.name]: event.target.value,
                        }))}
                      >
                        <MenuItem value="">Not observed</MenuItem>
                        {variable.states.map((state) => (
                          <MenuItem key={state} value={state}>{state}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  ))}
                </Stack>
                <FormControl fullWidth size="small" sx={{ mt: 1.5 }}>
                  <InputLabel id="inference-method-label">Inference method</InputLabel>
                  <Select
                    labelId="inference-method-label"
                    label="Inference method"
                    value={method}
                    onChange={(event) => setMethod(event.target.value)}
                  >
                    <MenuItem value="exact">Exact variable elimination</MenuItem>
                    <MenuItem value="belief_propagation">Approximate belief propagation</MenuItem>
                  </Select>
                </FormControl>
                {model.type === "bayesian_network" && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2">d-separation check</Typography>
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                      <FormControl fullWidth size="small">
                        <InputLabel id="dsep-first-label">First node</InputLabel>
                        <Select
                          labelId="dsep-first-label"
                          label="First node"
                          value={firstNode}
                          onChange={(event) => setFirstNode(event.target.value)}
                        >
                          {model.variables.map(({ name }) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                        </Select>
                      </FormControl>
                      <FormControl fullWidth size="small">
                        <InputLabel id="dsep-second-label">Second node</InputLabel>
                        <Select
                          labelId="dsep-second-label"
                          label="Second node"
                          value={secondNode}
                          onChange={(event) => setSecondNode(event.target.value)}
                        >
                          {model.variables.map(({ name }) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                        </Select>
                      </FormControl>
                    </Stack>
                    <TextField
                      fullWidth
                      size="small"
                      label="Condition on (comma-separated)"
                      value={conditionedText}
                      onChange={(event) => setConditionedText(event.target.value)}
                      sx={{ mt: 1 }}
                    />
                  </Box>
                )}
                <Button fullWidth variant="contained" onClick={infer} disabled={busy || !query} sx={{ mt: 2 }}>
                  Calculate marginal
                </Button>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                  <Button fullWidth variant="outlined" disabled={busy} onClick={runMaxSum}>
                    Run max-sum
                  </Button>
                  <Button fullWidth variant="outlined" disabled={busy} onClick={calculatePartition}>
                    Compute partition Z
                  </Button>
                </Stack>
              </>
            )}
            {result && (
              <Box sx={{ mt: 2 }}>
                <Typography sx={{ fontWeight: 700 }}>
                  P({result.query} | observed evidence)
                </Typography>
                {result.states.map((state, index) => (
                  <Box key={state} sx={{ mt: 1 }}>
                    <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                      <Typography variant="body2">{state}</Typography>
                      <Typography variant="body2">{(result.probabilities[index] * 100).toFixed(2)}%</Typography>
                    </Stack>
                    <Slider
                      value={result.probabilities[index] * 100}
                      min={0}
                      max={100}
                      disabled
                      aria-label={`${state} probability`}
                      sx={{ py: 0.5 }}
                    />
                  </Box>
                ))}
                {result.converged !== undefined && (
                  <Typography variant="caption" color="text.secondary">
                    Belief propagation: {result.converged ? "converged" : "iteration limit reached"} after {result.iterations} iterations.
                  </Typography>
                )}
                {result.d_separated !== undefined && (
                  <Alert severity="info" sx={{ mt: 1 }}>
                    Nodes {result.d_separated ? "are" : "are not"} d-separated under the selected conditioning set.
                  </Alert>
                )}
                {result.message_trace?.map((step) => (
                  <Box component="details" key={step.iteration} sx={{ mt: 1 }}>
                    <Box component="summary" sx={{ cursor: "pointer" }}>
                      Sum-product messages · iteration {step.iteration}
                    </Box>
                    <Typography component="pre" variant="caption" sx={{ overflowX: "auto" }}>
                      {JSON.stringify(step, null, 2)}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
            {maxSumResult && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Max-sum best state for {maxSumResult.query}: <strong>{maxSumResult.best_state}</strong>
                {" "}· {maxSumResult.converged ? "converged" : "iteration limit reached"}.
                {maxSumResult.message_trace?.map((step) => (
                  <Box component="details" key={`max-${step.iteration}`} sx={{ mt: 1 }}>
                    <Box component="summary" sx={{ cursor: "pointer" }}>
                      Max-sum messages · iteration {step.iteration}
                    </Box>
                    <Typography component="pre" variant="caption" sx={{ overflowX: "auto" }}>
                      {JSON.stringify(step, null, 2)}
                    </Typography>
                  </Box>
                ))}
              </Alert>
            )}
            {partition !== null && (
              <Alert severity="success" sx={{ mt: 2 }}>
                Exact partition function Z = {partition.toPrecision(6)}.
              </Alert>
            )}
          </Paper>
        </Grid>

        <Grid size={12}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" gutterBottom>Learn Bayesian network parameters</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Provide complete discrete observations. Additive smoothing avoids zero probabilities
              for parent configurations that were not observed.
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={4}
              label="Training records (JSON array)"
              value={trainingRows}
              onChange={(event) => setTrainingRows(event.target.value)}
              placeholder='[{"Cause":"absent","SignalA":"quiet"}]'
              slotProps={{ htmlInput: { "aria-label": "Bayesian network training records" } }}
              sx={{ "& textarea": { fontFamily: "monospace", fontSize: 13 } }}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 1.5, alignItems: { sm: "center" } }}>
              <Box sx={{ width: { xs: "100%", sm: 260 } }}>
                <Typography variant="body2">Smoothing: {smoothing.toFixed(1)}</Typography>
                <Slider value={smoothing} min={0} max={5} step={0.5} onChange={(_, value) => setSmoothing(value as number)} />
              </Box>
              <Button
                variant="outlined"
                disabled={!model}
                onClick={() => setTrainingRows(JSON.stringify(enumerateRecords(model?.variables ?? []), null, 2))}
              >
                Insert state-combination examples
              </Button>
              <Button
                variant="contained"
                disabled={busy || model?.type !== "bayesian_network"}
                onClick={learn}
              >
                Learn CPDs from records
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>
      <TutorChat
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        concept="discrete graphical models, Bayesian networks, Markov random fields, factor graphs, and inference"
        studioContext={tutorContext}
      />
    </Box>
  );
}
