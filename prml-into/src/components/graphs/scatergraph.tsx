
import { useMemo, useState } from "react";

import {
  Box,
  Alert,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { MelbourneHouse } from "../../utils";


interface HousePriceChartProps {
  houses: MelbourneHouse[];
}

type NumericFeature =
  | "Price"
  | "Rooms"
  | "Distance"
  | "Postcode"
  | "Bedroom2"
  | "Bathroom"
  | "Car"
  | "Landsize"
  | "BuildingArea"
  | "YearBuilt"
  | "Lattitude"
  | "Longtitude"
  | "Propertycount";

const features: { value: NumericFeature; label: string }[] = [
  { value: "Rooms", label: "Rooms" },
  { value: "Distance", label: "Distance" },
  { value: "Postcode", label: "Postcode" },
  { value: "Bedroom2", label: "Bedrooms" },
  { value: "Bathroom", label: "Bathrooms" },
  { value: "Car", label: "Car spaces" },
  { value: "Landsize", label: "Land size" },
  { value: "BuildingArea", label: "Building area" },
  { value: "YearBuilt", label: "Year built" },
  { value: "Lattitude", label: "Latitude" },
  { value: "Longtitude", label: "Longitude" },
  { value: "Propertycount", label: "Property count" },
];

type GroupFeature = "None" | "Type" | "Method" | "Regionname" | "CouncilArea";
type MarginalFeature = NumericFeature | "Type" | "Method" | "Regionname";
type CategoricalFeature = "Type" | "Method" | "Regionname" | "CouncilArea" | "Suburb" | "SellerG";
const categoricalFeatures: { value: CategoricalFeature; label: string }[] = [
  { value: "Type", label: "House type" },
  { value: "Method", label: "Sale method" },
  { value: "Regionname", label: "Region" },
  { value: "CouncilArea", label: "Council area" },
  { value: "Suburb", label: "Suburb" },
  { value: "SellerG", label: "Seller group" },
];
type MarginalResult = {
  kind: "continuous" | "discrete" | "categorical";
  data: Array<{ x: number | string; y: number }>;
  observations_used: number;
};

const HousePriceChart = ({ houses }: HousePriceChartProps) => {
    
  const [viewMode, setViewMode] = useState<"univariate" | "multivariate">("multivariate");
  const [multivariateMode, setMultivariateMode] = useState<"numeric" | "numeric-category" | "categorical">("numeric");
  const [xFeature, setXFeature] = useState<NumericFeature>("Rooms");
  const [yFeature, setYFeature] = useState<NumericFeature>("Price");
  const [groupFeature, setGroupFeature] = useState<GroupFeature>("None");
  const [marginalFeature, setMarginalFeature] = useState<MarginalFeature>("Rooms");
  const [marginalResult, setMarginalResult] = useState<MarginalResult | null>(null);
  const [marginalError, setMarginalError] = useState("");
  const [marginalLoading, setMarginalLoading] = useState(false);
  const [categoryFeature, setCategoryFeature] = useState<CategoricalFeature>("Type");
  const [categoryNumericFeature, setCategoryNumericFeature] = useState<NumericFeature>("Price");
  const [rowCategory, setRowCategory] = useState<CategoricalFeature>("Type");
  const [columnCategory, setColumnCategory] = useState<CategoricalFeature>("Method");

  const loadMarginal = async () => {
    setMarginalError("");
    setMarginalLoading(true);
    setMarginalResult(null);
    try {
      const response = await fetch(
        `/api/distribution/marginal?feature=${encodeURIComponent(marginalFeature)}`,
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "Could not load this distribution.",
        );
      }
      setMarginalResult(payload as MarginalResult);
    } catch (error) {
      setMarginalError(error instanceof Error ? error.message : "Could not load this distribution.");
    } finally {
      setMarginalLoading(false);
    }
  };

  const chartData = useMemo(() => {
    return houses
      .filter(
        (house) =>
          house[xFeature] !== null &&
          house[yFeature] !== null &&
          typeof house[xFeature] === "number"
      )
      .map((house) => ({
        x: house[xFeature] as number,
        y: house[yFeature] as number,
        group: groupFeature === "None"
          ? "All observations"
          : String(house[groupFeature] ?? "Unknown"),
        house,
      }));
  }, [houses, xFeature, yFeature, groupFeature]);

  const groups = useMemo(
    () => [...new Set(chartData.map((point) => point.group))],
    [chartData],
  );

  const categoryComparison = useMemo(() => {
    const counts = new Map<string, number>();
    for (const house of houses) {
      const value = house[categoryFeature];
      if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 8)
      .map(([value]) => value);
  }, [houses, categoryFeature]);

  const categoryComparisonData = useMemo(() => {
    const hasOther = houses.some((house) => {
      const value = house[categoryFeature];
      return value !== null && !categoryComparison.includes(value);
    });
    const categories = [...categoryComparison, ...(hasOther ? ["Other"] : [])];
    const points = houses.flatMap((house, index) => {
      const rawCategory = house[categoryFeature];
      const value = house[categoryNumericFeature];
      if (rawCategory === null || typeof value !== "number" || !Number.isFinite(value)) return [];
      const category = categoryComparison.includes(rawCategory) ? rawCategory : "Other";
      const categoryIndex = categories.indexOf(category);
      return [{
        x: categoryIndex + ((index % 9) - 4) * 0.018,
        y: value,
        category,
      }];
    });
    return { categories, points };
  }, [houses, categoryFeature, categoryNumericFeature, categoryComparison]);

  const categoryCrossTab = useMemo(() => {
    const getTopValues = (feature: CategoricalFeature) => {
      const counts = new Map<string, number>();
      for (const house of houses) {
        const value = house[feature];
        if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      return [...counts.entries()]
        .sort((left, right) => right[1] - left[1])
        .slice(0, 8)
        .map(([value]) => value);
    };
    const rows = getTopValues(rowCategory);
    const columns = getTopValues(columnCategory);
    const hasOtherRows = houses.some((house) => {
      const value = house[rowCategory];
      return value !== null && !rows.includes(value);
    });
    const hasOtherColumns = houses.some((house) => {
      const value = house[columnCategory];
      return value !== null && !columns.includes(value);
    });
    const displayRows = [...rows, ...(hasOtherRows ? ["Other"] : [])];
    const displayColumns = [...columns, ...(hasOtherColumns ? ["Other"] : [])];
    const counts = new Map<string, Map<string, number>>();
    for (const house of houses) {
      const rawRow = house[rowCategory];
      const rawColumn = house[columnCategory];
      if (rawRow === null || rawColumn === null) continue;
      const row = rows.includes(rawRow) ? rawRow : "Other";
      const column = columns.includes(rawColumn) ? rawColumn : "Other";
      const rowCounts = counts.get(row) ?? new Map<string, number>();
      rowCounts.set(column, (rowCounts.get(column) ?? 0) + 1);
      counts.set(row, rowCounts);
    }
    const data = displayRows.map((row) => {
      const record: Record<string, string | number> = { category: row };
      for (const column of displayColumns) {
        record[column] = counts.get(row)?.get(column) ?? 0;
      }
      return record;
    });
    return { rows: displayRows, columns: displayColumns, data };
  }, [houses, rowCategory, columnCategory]);

  const selectedFeature = features.find(
    (feature) => feature.value === xFeature
  );
  const selectedYFeature = features.find(
    (feature) => feature.value === yFeature
  );

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1320,
        mx: "auto",
        mt: { xs: 9, md: 10 },
        mb: 6,
        p: { xs: 2, md: 4 },
        border: "1px solid",
        borderColor: "rgba(148, 163, 184, 0.22)",
        borderRadius: 4,
        bgcolor: "rgba(255, 255, 255, 0.86)",
        boxShadow: "0 18px 48px rgba(15, 23, 42, 0.07)",
      }}
    >
      <Typography
        variant="h5"
        gutterBottom
        sx={{ textAlign: "center", fontWeight: 800, letterSpacing: "-0.025em", mb: 3 }}
      >
        Numerical and Categorical Data Visualisation
      </Typography>

      <FormControl sx={{ display: "flex", width: "fit-content", minWidth: 250, mb: 3, mx: "auto" }}>
        <InputLabel id="visualization-mode-label">Visualization format</InputLabel>
        <Select
          labelId="visualization-mode-label"
          value={viewMode}
          label="Visualization format"
          onChange={(event) => setViewMode(event.target.value as "univariate" | "multivariate")}
        >
          <MenuItem value="univariate">Univariate distribution</MenuItem>
          <MenuItem value="multivariate">Multivariate analysis</MenuItem>
        </Select>
      </FormControl>

      {viewMode === "univariate" ? (
        <Box>
          <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 2, flexWrap: "wrap" }}>
            <FormControl sx={{ minWidth: 240 }}>
              <InputLabel id="marginal-feature-label">Variable</InputLabel>
              <Select
                labelId="marginal-feature-label"
                value={marginalFeature}
                label="Variable"
                onChange={(event) => {
                  setMarginalFeature(event.target.value as MarginalFeature);
                  setMarginalResult(null);
                }}
              >
                {features.map((item) => (
                  <MenuItem key={item.value} value={item.value}>{item.label} (numeric)</MenuItem>
                ))}
                <MenuItem value="Type">House type (discrete)</MenuItem>
                <MenuItem value="Method">Sale method (discrete)</MenuItem>
                <MenuItem value="Regionname">Region (discrete)</MenuItem>
                <MenuItem value="CouncilArea">Council area (discrete)</MenuItem>
              </Select>
            </FormControl>
            <Button variant="contained" onClick={loadMarginal} disabled={marginalLoading}>
              {marginalLoading ? "Loading..." : "Plot distribution"}
            </Button>
          </Stack>
          {marginalError && <Alert severity="error" sx={{ mb: 2 }}>{marginalError}</Alert>}
          {marginalResult && (
            <>
              <Typography color="text.secondary" sx={{ mb: 1 }}>
                {marginalResult.kind === "continuous" ? "Continuous density (KDE)" : "Discrete/categorical probability mass"}
                {" · "}n = {marginalResult.observations_used}
              </Typography>
              <Box sx={{ width: "100%", height: 440 }}>
                <ResponsiveContainer width="100%" height="100%">
                  {marginalResult.kind === "continuous" ? (
                    <LineChart data={marginalResult.data} margin={{ top: 10, right: 25, bottom: 45, left: 20 }}>
                      <CartesianGrid />
                      <XAxis dataKey="x" type="number" label={{ value: marginalFeature, position: "insideBottom", offset: -20 }} />
                      <YAxis tickFormatter={(value) => Number(value).toPrecision(3)} label={{ value: "Density", angle: -90, position: "insideLeft" }} />
                      <Tooltip formatter={(value) => Number(value).toPrecision(5)} />
                      <Line type="monotone" dataKey="y" name="KDE density" stroke="#1976d2" strokeWidth={2} dot={false} />
                    </LineChart>
                  ) : (
                    <BarChart data={marginalResult.data} margin={{ top: 10, right: 25, bottom: 65, left: 20 }}>
                      <CartesianGrid />
                      <XAxis dataKey="x" interval="preserveStartEnd" angle={-30} textAnchor="end" height={75} label={{ value: marginalFeature, position: "insideBottom", offset: -18 }} />
                      <YAxis tickFormatter={(value) => `${(Number(value) * 100).toFixed(0)}%`} label={{ value: "Probability", angle: -90, position: "insideLeft" }} />
                      <Tooltip formatter={(value) => `${(Number(value) * 100).toFixed(2)}%`} />
                      <Bar dataKey="y" name="Probability" fill="#1976d2" />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </Box>
            </>
          )}
        </Box>
      ) : (
      <>
      <FormControl sx={{ minWidth: 280, mb: 3 }}>
        <InputLabel id="multivariate-mode-label">Multivariate view</InputLabel>
        <Select
          labelId="multivariate-mode-label"
          value={multivariateMode}
          label="Multivariate view"
          onChange={(event) => setMultivariateMode(event.target.value as typeof multivariateMode)}
        >
          <MenuItem value="numeric">Numeric relationships (2 numeric + optional category)</MenuItem>
          <MenuItem value="numeric-category">Numeric outcome by category</MenuItem>
          <MenuItem value="categorical">Categorical cross-tabulation</MenuItem>
        </Select>
      </FormControl>

      {multivariateMode === "numeric" && (
      <>
      <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 3, flexWrap: "wrap" }}>
        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel id="x-feature-label">X-axis numeric feature</InputLabel>
          <Select
            labelId="x-feature-label"
            value={xFeature}
            label="X-axis numeric feature"
            onChange={(event) => {
              const next = event.target.value as NumericFeature;
              setXFeature(next);
              if (next === yFeature) {
                setYFeature(features.find((item) => item.value !== next)?.value ?? "Price");
              }
            }}
          >
            {features.filter((feature) => feature.value !== yFeature).map((feature) => (
              <MenuItem key={feature.value} value={feature.value}>{feature.label}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel id="y-feature-label">Y-axis numeric feature</InputLabel>
          <Select
            labelId="y-feature-label"
            value={yFeature}
            label="Y-axis numeric feature"
            onChange={(event) => setYFeature(event.target.value as NumericFeature)}
          >
            {features.filter((feature) => feature.value !== xFeature).map((feature) => (
              <MenuItem key={feature.value} value={feature.value}>{feature.label}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel id="group-feature-label">Stratify by category</InputLabel>
          <Select
            labelId="group-feature-label"
            value={groupFeature}
            label="Stratify by category"
            onChange={(event) => setGroupFeature(event.target.value as GroupFeature)}
          >
            <MenuItem value="None">No grouping</MenuItem>
            <MenuItem value="Type">House type (discrete)</MenuItem>
            <MenuItem value="Method">Sale method (discrete)</MenuItem>
            <MenuItem value="Regionname">Region (discrete)</MenuItem>
            <MenuItem value="CouncilArea">Council area (discrete)</MenuItem>
          </Select>
        </FormControl>
      </Stack>

      <ResponsiveContainer width="100%" height={500}>
        <ScatterChart
          margin={{
            top: 20,
            right: 30,
            bottom: 40,
            left: 60,
          }}
        >
          <CartesianGrid />

          <XAxis
            type="number"
            dataKey="x"
            name={selectedFeature?.label}
            label={{
              value: selectedFeature?.label,
              position: "insideBottom",
              offset: -20,
            }}
          />

          <YAxis
            type="number"
            dataKey="y"
            name={selectedYFeature?.label}
            tickFormatter={(value) =>
              yFeature === "Price" ? `$${Number(value).toLocaleString()}` : Number(value).toLocaleString()
            }
            label={{
              value: selectedYFeature?.label,
              angle: -90,
              position: "insideLeft",
            }}
          />

          <Tooltip
            formatter={(value, name) => {
              const formatted = yFeature === "Price"
                ? `$${Number(value).toLocaleString()}`
                : Number(value).toLocaleString();
              return [formatted, String(name ?? selectedYFeature?.label)];
            }}
            labelFormatter={() => ""}
          />

          {groups.map((group, index) => (
            <Scatter
              key={group}
              name={group}
              data={chartData.filter((point) => point.group === group)}
              fill={["#1976d2", "#ed6c02", "#2e7d32", "#d32f2f", "#7b1fa2", "#00838f"][index % 6]}
              fillOpacity={0.65}
            />
          ))}
        </ScatterChart>
      </ResponsiveContainer>

      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ mt: 1 }}
      >
        Showing {chartData.length} complete observations. X-axis:{" "}
        <strong>{selectedFeature?.label}</strong>; Y-axis:{" "}
        <strong>{selectedYFeature?.label}</strong>. {groupFeature === "None"
          ? "Choose a discrete category to compare groups."
          : `Colour groups represent ${groupFeature}.`}
      </Typography>
      </>
      )}

      {multivariateMode === "numeric-category" && (
        <Box>
          <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 3, flexWrap: "wrap" }}>
            <FormControl sx={{ minWidth: 230 }}>
              <InputLabel id="category-feature-label">Categorical feature</InputLabel>
              <Select
                labelId="category-feature-label"
                value={categoryFeature}
                label="Categorical feature"
                onChange={(event) => setCategoryFeature(event.target.value as CategoricalFeature)}
              >
                {categoricalFeatures.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl sx={{ minWidth: 230 }}>
              <InputLabel id="category-numeric-label">Numeric measure</InputLabel>
              <Select
                labelId="category-numeric-label"
                value={categoryNumericFeature}
                label="Numeric measure"
                onChange={(event) => setCategoryNumericFeature(event.target.value as NumericFeature)}
              >
                {features.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Each dot is an observation; horizontal jitter makes overlapping values visible. Categories beyond the eight most common are grouped as Other.
          </Typography>
          <ResponsiveContainer width="100%" height={480}>
            <ScatterChart margin={{ top: 20, right: 30, bottom: 45, left: 55 }}>
              <CartesianGrid />
              <XAxis
                type="number"
                dataKey="x"
                domain={[-0.5, Math.max(0.5, categoryComparisonData.categories.length - 0.5)]}
                ticks={categoryComparisonData.categories.map((_, index) => index)}
                tickFormatter={(value) => categoryComparisonData.categories[value] ?? ""}
                label={{ value: categoryFeature, position: "insideBottom", offset: -20 }}
              />
              <YAxis type="number" dataKey="y" name={categoryNumericFeature} label={{ value: categoryNumericFeature, angle: -90, position: "insideLeft" }} />
              <Tooltip formatter={(value, name) => [Number(value).toLocaleString(), String(name)]} />
              {categoryComparisonData.categories.map((category, index) => (
                <Scatter
                  key={category}
                  name={category}
                  data={categoryComparisonData.points.filter((point) => point.category === category)}
                  fill={["#1976d2", "#ed6c02", "#2e7d32", "#d32f2f", "#7b1fa2", "#00838f", "#9c27b0", "#607d8b", "#795548"][index % 9]}
                  fillOpacity={0.55}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </Box>
      )}

      {multivariateMode === "categorical" && (
        <Box>
          <Stack direction="row" spacing={2} useFlexGap sx={{ mb: 3, flexWrap: "wrap" }}>
            <FormControl sx={{ minWidth: 230 }}>
              <InputLabel id="row-category-label">Rows / first category</InputLabel>
              <Select
                labelId="row-category-label"
                value={rowCategory}
                label="Rows / first category"
                onChange={(event) => {
                  const next = event.target.value as CategoricalFeature;
                  setRowCategory(next);
                  if (next === columnCategory) {
                    setColumnCategory(categoricalFeatures.find((item) => item.value !== next)?.value ?? "Method");
                  }
                }}
              >
                {categoricalFeatures.filter((item) => item.value !== columnCategory).map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl sx={{ minWidth: 230 }}>
              <InputLabel id="column-category-label">Columns / second category</InputLabel>
              <Select
                labelId="column-category-label"
                value={columnCategory}
                label="Columns / second category"
                onChange={(event) => setColumnCategory(event.target.value as CategoricalFeature)}
              >
                {categoricalFeatures.filter((item) => item.value !== rowCategory).map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Stacked counts show how pairs of categorical values co-occur. Low-frequency categories are grouped as Other.
          </Typography>
          <ResponsiveContainer width="100%" height={460}>
            <BarChart data={categoryCrossTab.data} margin={{ top: 15, right: 25, bottom: 65, left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="category" angle={-25} textAnchor="end" height={65} label={{ value: rowCategory, position: "insideBottom", offset: -18 }} />
              <YAxis label={{ value: "Observation count", angle: -90, position: "insideLeft" }} />
              <Tooltip />
              <Legend />
              {categoryCrossTab.columns.map((category, index) => (
                <Bar
                  key={category}
                  dataKey={category}
                  stackId="categories"
                  name={category}
                  fill={["#1976d2", "#ed6c02", "#2e7d32", "#d32f2f", "#7b1fa2", "#00838f", "#9c27b0", "#607d8b", "#795548"][index % 9]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Box>
      )}
      </>
      )}
    </Box>
  );
};

export default HousePriceChart;

