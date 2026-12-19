import {
  Alert,
  Box,
  CircularProgress,
  Paper,
  TextField,
  Typography,
} from "@mui/material";

import { useEffect, useState } from "react";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CATEGORY_LABELS,
  type MultinomialItem,
  type MultinomialResponse,
} from "../../utils";


const FEATURES = [
  { value: "Type", label: "A House And Which Type Of A House" },
  { value: "Method", label: " Method Of Selling It / Sale Status" },
  { value: "Regionname", label: "Region Name" },
  { value: "CouncilArea", label: "Council Area" },
];


interface MultinomialChartProps {
  feature: string;
  label: string;
}


const MultinomialChart = ({ feature, label }: MultinomialChartProps) => {
  const [chartData, setChartData] = useState<MultinomialItem[]>([]);
  const [meta, setMeta] = useState<MultinomialResponse | null>(null);
  const [priorAlpha, setPriorAlpha] = useState("1");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ feature, prior_alpha: priorAlpha });
        const response = await fetch(`/api/multinomial?${params}`);
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(
            typeof payload.error === "string"
              ? payload.error
              : "Could not load multinomial probabilities.",
          );
        }
        if (active) {
          const result = payload as MultinomialResponse;
          setChartData(result.combined);
          setMeta(result);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load multinomial probabilities.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [feature, priorAlpha]);

  const translatedData = chartData.map((item) => ({
    ...item,
    category:
      CATEGORY_LABELS[feature]?.[item.category] ?? item.category,
  }));

  return (
    <Paper
      elevation={3}
      sx={{
        p: 3,
        mb: 4,
        border: "1px solid",
        borderColor: "rgba(148, 163, 184, 0.22)",
        borderRadius: 3,
        boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
      }}
    >
      <Typography variant="h5" sx={{ textAlign: "center", mb: 2 }}>
        {label}
      </Typography>

      <TextField
        label="Symmetric Dirichlet prior α"
        type="number"
        value={priorAlpha}
        onChange={(event) => setPriorAlpha(event.target.value)}
        slotProps={{ htmlInput: { min: 0.01, step: 0.1 } }}
        sx={{ mb: 2, minWidth: 250 }}
        helperText="Posterior means update as you change α."
      />

      {meta && (
        <Typography
          variant="body2"
          sx={{ textAlign: "center", mb: 2, color: "text.secondary" }}
        >
          N = {meta.n} &nbsp;|&nbsp; K = {meta.k} categories &nbsp;|&nbsp;
          Prior α₀ = {meta.prior.alpha0} &nbsp;→&nbsp; posterior α₀ ={" "}
          {meta.posterior.alpha0.toFixed(0)}
        </Typography>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading && <CircularProgress size={24} />}
      <Box sx={{ width: "100%", height: 380 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={translatedData}
            margin={{ top: 10, right: 25, left: 20, bottom: 75 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="category"
              angle={-35}
              textAnchor="end"
              interval="preserveStartEnd"
              height={70}
            />
            <YAxis
              label={{
                value: "Probability",
                angle: -90,
                position: "insideLeft",
              }}
            />
            <Tooltip
              labelFormatter={(value) => `${feature}: ${value}`}
              formatter={(value) =>
                typeof value === "number"
                  ? value.toFixed(4)
                  : String(value ?? "")
              }
            />
            <Legend />
            <Line
              dataKey="mle"
              name="MLE"
              type="linear"
              stroke="#1976d2"
              strokeWidth={2}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="posterior"
              name="Dirichlet posterior mean"
              type="linear"
              stroke="#ed6c02"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </Box>

      {meta && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Log-likelihood: {meta.log_likelihood.toFixed(4)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Log multinomial coefficient:{" "}
            {meta.log_multinomial_coefficient.toFixed(4)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Dirichlet PDF at MLE: {meta.dirichlet_pdf_at_mle.toFixed(4)}
          </Typography>
        </Box>
      )}
    </Paper>
  );
};


const MultinomialGraph = () => {
  return (
    <Box
      sx={{
        width: "100%",
        p: { xs: 2, md: 4 },
        pt: { xs: 11, md: 12 },
        pb: 6,
        maxWidth: 1050,
        mx: "auto",
      }}
    >
      <Typography
        variant="h4"
        sx={{ textAlign: "center", mb: 1, fontWeight: 800, letterSpacing: "-0.03em" }}
      >
        Multinomial Distribution
      </Typography>

      <Typography
        variant="body1"
        sx={{ textAlign: "center", mb: 4, color: "text.secondary" }}
      >
        Compare category-wise maximum-likelihood probabilities with the
        Dirichlet posterior mean across housing type, sale method, region, and
        council area. Adjust the symmetric prior concentration α to see how
        stronger prior belief smooths categories with fewer observations.
      </Typography>

      {FEATURES.map((f) => (
        <MultinomialChart
          key={f.value}
          feature={f.value}
          label={f.label}
        />
      ))}
    </Box>
  );
};


export default MultinomialGraph;