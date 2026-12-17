import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  FormGroup,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

interface RetailVariable {
  name: string;
  source_column: string;
  variable_type: string;
  states: string[];
  counts: Record<string, number>;
  missing_count: number;
}

interface RetailConfig {
  bins: Record<string, number>;
  strategy: "quantile" | "equal_width";
  date_features: string[];
  high_value_threshold: number | null;
}

interface PreparedRetail {
  name: string;
  rows: number;
  variables: RetailVariable[];
  config: RetailConfig;
  columns: Array<{
    name: string;
    type: string;
    missing_count: number;
    invalid_count: number;
    unique_values: number;
  }>;
  preview: Array<Record<string, string | number | null>>;
  identifiers_excluded: string[];
  deterministic_relationship: {
    equation: string;
    valid_rows: number;
    matching_rows: number;
    mismatch_rows: number;
    holds_for_all_valid_rows: boolean;
    interpretation: string;
  };
}

interface RetailExercise {
  id: string;
  title: string;
  query: string;
  evidence: Record<string, string>;
  explanation: string;
  result?: {
    states: string[];
    probabilities: number[];
    observations: number;
    source: string;
  };
  before?: {
    states: string[];
    probabilities: number[];
    observations: number;
  };
  after?: {
    states: string[];
    probabilities: number[];
    observations: number;
  };
  conditional_mutual_information_bits?: number;
}

interface RetailModel {
  name: string;
  type: "bayesian_network" | "markov_random_field" | "factor_graph";
  variables: Array<{ name: string; states: string[] }>;
  edges: string[][];
  factors: Array<{ variables: string[]; values: unknown }>;
}

interface Props {
  model: RetailModel | null;
  query: string;
  evidence: Record<string, string>;
  onModelLearned: (model: RetailModel) => void;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body: unknown = await response.json();
  if (!response.ok) {
    const result = body as { error?: unknown };
    throw new Error(typeof result.error === "string" ? result.error : `Request failed (${response.status}).`);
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
    const result = body as { error?: unknown };
    throw new Error(typeof result.error === "string" ? result.error : `Request failed (${response.status}).`);
  }
  return body as T;
}

export default function GraphicalModelsRetailPanel({
  model,
  query,
  evidence,
  onModelLearned,
}: Props) {
  const [prepared, setPrepared] = useState<PreparedRetail | null>(null);
  const [config, setConfig] = useState<RetailConfig | null>(null);
  const [exercises, setExercises] = useState<RetailExercise[]>([]);
  const [selectedExercise, setSelectedExercise] = useState<RetailExercise | null>(null);
  const [selectedVariables, setSelectedVariables] = useState<string[]>([]);
  const [edges, setEdges] = useState<string[][]>([]);
  const [structureTrace, setStructureTrace] = useState<Array<{
    edge: string[];
    gain: number;
    score: number;
  }>>([]);
  const [edgeParent, setEdgeParent] = useState("");
  const [edgeChild, setEdgeChild] = useState("");
  const [smoothing, setSmoothing] = useState(1);
  const [factorModelType, setFactorModelType] = useState<
    "markov_random_field" | "factor_graph"
  >("markov_random_field");
  const [structureScore, setStructureScore] = useState<number | null>(null);
  const [compareResult, setCompareResult] = useState<{
    empirical: { states: string[]; probabilities: number[]; observations: number };
    model: { states: string[]; probabilities: number[] };
    note: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadExercises = async (nextConfig: RetailConfig) => {
    const response = await postJson<{ exercises: RetailExercise[] }>(
      "/api/graphical-models/dataset/exercises",
      { config: nextConfig },
    );
    setExercises(response.exercises);
    setSelectedExercise(response.exercises[0] ?? null);
  };

  useEffect(() => {
    let active = true;
    getJson<PreparedRetail>("/api/graphical-models/dataset")
      .then((dataset) => {
        if (!active) return;
        setPrepared(dataset);
        setConfig(dataset.config);
        const defaults = [
          "Gender",
          "AgeGroup",
          "ProductCategory",
          "Quantity",
          "PricePerUnitBand",
          "HighValue",
          "Month",
          "DayOfWeek",
        ].filter((name) => dataset.variables.some((variable) => variable.name === name));
        setSelectedVariables(defaults);
        void loadExercises(dataset.config).catch((caught: unknown) => {
          if (active) {
            setError(caught instanceof Error ? caught.message : "Could not load retail exercises.");
          }
        });
        void postJson<{ model: RetailModel }>("/api/graphical-models/dataset/learn", {
          config: dataset.config,
          variables: defaults,
          edges: [],
          smoothing: 1,
          name: "Retail sales Bayesian network",
        })
          .then(({ model: learned }) => {
            if (active) onModelLearned(learned);
          })
          .catch((caught: unknown) => {
            if (active) {
              setError(caught instanceof Error ? caught.message : "Could not initialize a retail model.");
            }
          });
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load retail data.");
      });
    return () => {
      active = false;
    };
  }, [onModelLearned]);

  const prepare = async () => {
    if (!config) return;
    setBusy(true);
    setError("");
    setCompareResult(null);
    try {
      const dataset = await postJson<PreparedRetail>("/api/graphical-models/dataset/prepare", {
        config,
      });
      setPrepared(dataset);
      setSelectedVariables((current) =>
        current.filter((name) => dataset.variables.some((variable) => variable.name === name)),
      );
      setEdges((current) => current.filter(([parent, child]) =>
        dataset.variables.some((variable) => variable.name === parent)
        && dataset.variables.some((variable) => variable.name === child),
      ));
      await loadExercises(dataset.config);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare the retail dataset.");
    } finally {
      setBusy(false);
    }
  };

  const learnModel = async (modelEdges = edges) => {
    if (!config || !selectedVariables.length) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<{ model: RetailModel }>("/api/graphical-models/dataset/learn", {
        config,
        variables: selectedVariables,
        edges: modelEdges,
        smoothing,
        name: "Retail sales Bayesian network",
      });
      onModelLearned(response.model);
      setCompareResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not learn model parameters.");
    } finally {
      setBusy(false);
    }
  };

  const learnStructure = async () => {
    if (!config || selectedVariables.length < 2) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<{
        edges: string[][];
        bic_score: number;
        search_trace: Array<{ edge: string[]; gain: number; score: number }>;
      }>("/api/graphical-models/dataset/structure-learn", {
        config,
        variables: selectedVariables,
        max_parents: 3,
        max_edges: 12,
      });
      setEdges(response.edges);
      setStructureScore(response.bic_score);
      setStructureTrace(response.search_trace);
      await learnModel(response.edges);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Structure search failed.");
    } finally {
      setBusy(false);
    }
  };

  const buildFactorModel = async () => {
    if (!config || !selectedVariables.length) return;
    setBusy(true);
    setError("");
    try {
      const uniqueEdges = [
        ...new Map(
          edges.map(([first, second]) => {
            const pair = first < second ? [first, second] : [second, first];
            return [pair.join("::"), pair] as const;
          }),
        ).values(),
      ];
      const response = await postJson<{ model: RetailModel }>(
        "/api/graphical-models/dataset/factor-model",
        {
          config,
          variables: selectedVariables,
          edges: uniqueEdges,
          type: factorModelType,
          smoothing,
        },
      );
      onModelLearned(response.model);
      setCompareResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not build retail factor model.");
    } finally {
      setBusy(false);
    }
  };

  const compare = async () => {
    if (!model || !query) return;
    setBusy(true);
    setError("");
    try {
      const response = await postJson<{
        empirical: { states: string[]; probabilities: number[]; observations: number };
        model: { states: string[]; probabilities: number[] };
        note: string;
      }>("/api/graphical-models/dataset/compare", {
        config,
        model,
        query,
        evidence: Object.fromEntries(
          Object.entries(evidence).filter(([, state]) => state !== ""),
        ),
      });
      setCompareResult(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not compare model and data.");
    } finally {
      setBusy(false);
    }
  };

  const addEdge = () => {
    if (!edgeParent || !edgeChild || edgeParent === edgeChild) return;
    if (edges.some(([parent, child]) => parent === edgeParent && child === edgeChild)) return;
    setEdges((current) => [...current, [edgeParent, edgeChild]]);
    setStructureScore(null);
    setStructureTrace([]);
  };

  const toggleVariable = (name: string, checked: boolean) => {
    setSelectedVariables((current) =>
      checked ? [...current, name] : current.filter((item) => item !== name),
    );
    setEdges((current) => current.filter(([parent, child]) =>
      (checked || name !== parent) && (checked || name !== child),
    ));
    if (!checked && edgeParent === name) setEdgeParent("");
    if (!checked && edgeChild === name) setEdgeChild("");
  };

  const distribution = (title: string, values: { states: string[]; probabilities: number[] }) => (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="subtitle2">{title}</Typography>
      {values.states.map((state, index) => (
        <Box key={state} sx={{ mt: 0.75 }}>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Typography variant="body2">{state}</Typography>
            <Typography variant="body2">{(values.probabilities[index] * 100).toFixed(2)}%</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={values.probabilities[index] * 100} />
        </Box>
      ))}
    </Box>
  );

  return (
    <Paper sx={{ p: 2.5, mt: 3 }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "center" } }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5">Retail transaction dataset</Typography>
          <Typography variant="body2" color="text.secondary">
            The default real-world source is retail_sales_dataset.csv. Identifiers remain visible
            in the raw preview but are excluded from probabilistic features.
          </Typography>
        </Box>
        <FormControl sx={{ minWidth: 250 }} size="small">
          <InputLabel id="retail-source-label">Dataset</InputLabel>
          <Select labelId="retail-source-label" label="Dataset" value="retail">
            <MenuItem value="retail">Retail sales · default</MenuItem>
            <MenuItem value="other" disabled>Compatible CSV · future source</MenuItem>
          </Select>
        </FormControl>
      </Stack>

      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {busy && <LinearProgress sx={{ mt: 2 }} />}
      {prepared && config && (
        <>
          <Alert severity="info" sx={{ mt: 2 }}>
            Loaded {prepared.rows.toLocaleString()} transactions. Excluded from model features:
            {" "}{prepared.identifiers_excluded.join(", ")}.
            {" "}{prepared.deterministic_relationship.equation} matches{" "}
            {prepared.deterministic_relationship.matching_rows}/{prepared.deterministic_relationship.valid_rows}
            {" "}valid rows. A learned association is not a causal claim.
          </Alert>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, md: 5 }}>
              <Typography variant="h6">Preparation settings</Typography>
              <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                <InputLabel id="retail-bin-strategy-label">Numeric binning</InputLabel>
                <Select
                  labelId="retail-bin-strategy-label"
                  label="Numeric binning"
                  value={config.strategy}
                  onChange={(event) => setConfig((current) => current
                    ? { ...current, strategy: event.target.value as RetailConfig["strategy"] }
                    : current)}
                >
                  <MenuItem value="quantile">Quantile bins</MenuItem>
                  <MenuItem value="equal_width">Equal-width bins</MenuItem>
                </Select>
              </FormControl>
              {(["Age", "Price per Unit", "Total Amount"] as const).map((column) => (
                <Box key={column} sx={{ mt: 1.5 }}>
                  <Typography variant="body2">{column}: {config.bins[column]} bins</Typography>
                  <Slider
                    value={config.bins[column]}
                    min={2}
                    max={10}
                    step={1}
                    valueLabelDisplay="auto"
                    onChange={(_, value) => setConfig((current) => current
                      ? { ...current, bins: { ...current.bins, [column]: value as number } }
                      : current)}
                  />
                </Box>
              ))}
              <FormGroup row>
                <FormControlLabel
                  control={<Checkbox
                    checked={config.date_features.includes("month")}
                    onChange={(event) => setConfig((current) => {
                      if (!current) return current;
                      const features = new Set(current.date_features);
                      if (event.target.checked) features.add("month");
                      else features.delete("month");
                      return { ...current, date_features: [...features] };
                    })}
                  />}
                  label="Derive month"
                />
                <FormControlLabel
                  control={<Checkbox
                    checked={config.date_features.includes("day_of_week")}
                    onChange={(event) => setConfig((current) => {
                      if (!current) return current;
                      const features = new Set(current.date_features);
                      if (event.target.checked) features.add("day_of_week");
                      else features.delete("day_of_week");
                      return { ...current, date_features: [...features] };
                    })}
                  />}
                  label="Derive weekday"
                />
              </FormGroup>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="High-value threshold (empty = median)"
                value={config.high_value_threshold ?? ""}
                onChange={(event) => setConfig((current) => current
                  ? {
                      ...current,
                      high_value_threshold: event.target.value === ""
                        ? null
                        : Number(event.target.value),
                    }
                  : current)}
                sx={{ mt: 1 }}
              />
              <Button variant="contained" disabled={busy} onClick={prepare} sx={{ mt: 1.5 }}>
                Apply preparation
              </Button>
            </Grid>
            <Grid size={{ xs: 12, md: 7 }}>
              <Typography variant="h6">Variable and state inspector</Typography>
              <TableContainer sx={{ maxHeight: 280, mt: 1 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Variable</TableCell>
                      <TableCell>Type / source</TableCell>
                      <TableCell>States and counts</TableCell>
                      <TableCell>Missing</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {prepared.variables.map((variable) => (
                      <TableRow key={variable.name}>
                        <TableCell>{variable.name}</TableCell>
                        <TableCell>{variable.variable_type}<br />{variable.source_column}</TableCell>
                        <TableCell>
                          {variable.states.map((state) => (
                            <Chip
                              key={state}
                              size="small"
                              label={`${state}: ${variable.counts[state] ?? 0}`}
                              sx={{ mr: 0.5, mb: 0.5 }}
                            />
                          ))}
                        </TableCell>
                        <TableCell>{variable.missing_count}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
          </Grid>

          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Typography variant="h6">Raw dataset preview</Typography>
              <TableContainer sx={{ maxHeight: 280, mt: 1 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      {prepared.columns.map(({ name }) => <TableCell key={name}>{name}</TableCell>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {prepared.preview.map((row, index) => (
                      <TableRow key={index}>
                        {prepared.columns.map(({ name }) => (
                          <TableCell key={name}>{String(row[name] ?? "Missing")}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Typography variant="caption" color="text.secondary">
                Raw Age, Price per Unit, and Total Amount remain unchanged; model features use
                separate discretized variables.
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Typography variant="h6">Retail probability exercises</Typography>
              <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                <InputLabel id="retail-exercise-label">Exercise</InputLabel>
                <Select
                  labelId="retail-exercise-label"
                  label="Exercise"
                  value={selectedExercise?.id ?? ""}
                  onChange={(event) => setSelectedExercise(
                    exercises.find((exercise) => exercise.id === event.target.value) ?? null,
                  )}
                >
                  {exercises.map((exercise) => (
                    <MenuItem key={exercise.id} value={exercise.id}>{exercise.title}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              {selectedExercise && (
                <>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {selectedExercise.explanation}
                  </Typography>
                  {selectedExercise.result && distribution(
                    `P(${selectedExercise.query} | ${JSON.stringify(selectedExercise.evidence)}) · n=${selectedExercise.result.observations}`,
                    selectedExercise.result,
                  )}
                  {selectedExercise.before && selectedExercise.after && (
                    <Grid container spacing={1}>
                      <Grid size={6}>{distribution("Before evidence", selectedExercise.before)}</Grid>
                      <Grid size={6}>{distribution("After evidence", selectedExercise.after)}</Grid>
                    </Grid>
                  )}
                  {selectedExercise.conditional_mutual_information_bits !== undefined && (
                    <Chip
                      sx={{ mt: 1 }}
                      label={`I(Gender; Category | AgeGroup) = ${selectedExercise.conditional_mutual_information_bits.toFixed(4)} bits`}
                    />
                  )}
                </>
              )}
            </Grid>
          </Grid>

          <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
            <Typography variant="h6">Build a retail Bayesian network</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose variables, add directed dependencies, and estimate every CPD from the
              prepared transaction rows. Identifier columns are never offered here.
            </Typography>
            <FormGroup row sx={{ mt: 1 }}>
              {prepared.variables.map((variable) => (
                <FormControlLabel
                  key={variable.name}
                  control={<Checkbox
                    checked={selectedVariables.includes(variable.name)}
                    onChange={(event) => toggleVariable(variable.name, event.target.checked)}
                  />}
                  label={variable.name}
                />
              ))}
            </FormGroup>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1, alignItems: "center" }}>
              <FormControl fullWidth size="small">
                <InputLabel id="retail-edge-parent-label">Parent</InputLabel>
                <Select
                  labelId="retail-edge-parent-label"
                  label="Parent"
                  value={edgeParent}
                  onChange={(event) => setEdgeParent(event.target.value)}
                >
                  {selectedVariables.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth size="small">
                <InputLabel id="retail-edge-child-label">Child</InputLabel>
                <Select
                  labelId="retail-edge-child-label"
                  label="Child"
                  value={edgeChild}
                  onChange={(event) => setEdgeChild(event.target.value)}
                >
                  {selectedVariables.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                </Select>
              </FormControl>
              <Button variant="outlined" onClick={addEdge} disabled={!edgeParent || !edgeChild || edgeParent === edgeChild}>
                Add edge
              </Button>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", mt: 1 }}>
              {edges.map(([parent, child], index) => (
                <Chip
                  key={`${parent}-${child}-${index}`}
                  label={`${parent} → ${child}`}
                  onDelete={() => setEdges((current) => current.filter((_, edgeIndex) => edgeIndex !== index))}
                />
              ))}
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 1.5, alignItems: { sm: "center" } }}>
              <Box sx={{ width: { xs: "100%", sm: 220 } }}>
                <Typography variant="body2">CPD additive smoothing: {smoothing.toFixed(1)}</Typography>
                <Slider value={smoothing} min={0} max={5} step={0.5} onChange={(_, value) => setSmoothing(value as number)} />
              </Box>
              <Button variant="contained" disabled={busy || !selectedVariables.length} onClick={() => learnModel()}>
                Learn parameters from data
              </Button>
              <Button variant="outlined" disabled={busy || selectedVariables.length < 2} onClick={learnStructure}>
                Run greedy BIC structure search
              </Button>
              {structureScore !== null && <Chip label={`BIC score ${structureScore.toFixed(2)}`} />}
            </Stack>
            {structureTrace.length > 0 && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Greedy BIC additions: {structureTrace.map(({ edge, gain }) =>
                    `${edge[0]} → ${edge[1]} (+${gain.toFixed(2)})`,
                  ).join(" · ")}
                </Typography>
              </Box>
            )}
            {selectedVariables.includes("HighValue")
              && (
                selectedVariables.includes("TotalAmountBand")
                || (
                  selectedVariables.includes("Quantity")
                  && selectedVariables.includes("PricePerUnitBand")
                )
              )
              && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  HighValue is derived from Total Amount. Do not use TotalAmountBand as evidence
                  for it, and do not combine Quantity with PricePerUnitBand when predicting
                  either transaction-value target: their product determines Total Amount.
                </Alert>
              )}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
              <FormControl fullWidth size="small">
                <InputLabel id="retail-factor-type-label">Undirected representation</InputLabel>
                <Select
                  labelId="retail-factor-type-label"
                  label="Undirected representation"
                  value={factorModelType}
                  onChange={(event) => setFactorModelType(
                    event.target.value as "markov_random_field" | "factor_graph",
                  )}
                >
                  <MenuItem value="markov_random_field">Markov random field</MenuItem>
                  <MenuItem value="factor_graph">Factor graph</MenuItem>
                </Select>
              </FormControl>
              <Button
                fullWidth
                variant="outlined"
                disabled={busy || selectedVariables.length < 1}
                onClick={buildFactorModel}
              >
                Build data-based factor model
              </Button>
            </Stack>
            <Button
              variant="text"
              disabled={busy || !model || !query}
              onClick={compare}
              sx={{ mt: 1 }}
            >
              Compare current model with empirical data
            </Button>
            {compareResult && (
              <>
                <Alert severity="info" sx={{ mt: 1 }}>{compareResult.note}</Alert>
                <Grid container spacing={2}>
                  <Grid size={6}>{distribution(`Observed data · n=${compareResult.empirical.observations}`, compareResult.empirical)}</Grid>
                  <Grid size={6}>{distribution("Selected model", compareResult.model)}</Grid>
                </Grid>
              </>
            )}
          </Paper>
          <Typography variant="h6" sx={{ mt: 2 }}>Raw schema quality checks</Typography>
          <TableContainer sx={{ maxHeight: 230, mt: 1 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>CSV column</TableCell>
                  <TableCell>Interpreted type</TableCell>
                  <TableCell>Missing</TableCell>
                  <TableCell>Invalid</TableCell>
                  <TableCell>Unique values</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {prepared.columns.map((column) => (
                  <TableRow key={column.name}>
                    <TableCell>{column.name}</TableCell>
                    <TableCell>{column.type}</TableCell>
                    <TableCell>{column.missing_count}</TableCell>
                    <TableCell>{column.invalid_count}</TableCell>
                    <TableCell>{column.unique_values}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Paper>
  );
}
