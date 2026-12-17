"""Retail CSV validation, discrete feature preparation, and structure learning."""

from __future__ import annotations

from collections import Counter
from math import log, prod
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from graphical_models.core import GraphicalModel


REQUIRED_COLUMNS = (
    "Transaction ID",
    "Date",
    "Customer ID",
    "Gender",
    "Age",
    "Product Category",
    "Quantity",
    "Price per Unit",
    "Total Amount",
)
IDENTIFIER_COLUMNS = {"Transaction ID", "Customer ID"}
BINNED_COLUMNS = {
    "Age": "AgeGroup",
    "Price per Unit": "PricePerUnitBand",
    "Total Amount": "TotalAmountBand",
}
BASE_CONFIG: dict[str, Any] = {
    "bins": {"Age": 4, "Price per Unit": 4, "Total Amount": 4},
    "strategy": "quantile",
    "date_features": ["month", "day_of_week"],
    "high_value_threshold": None,
}


class RetailDatasetError(ValueError):
    """Raised when the selected retail CSV cannot be safely prepared."""


def normalize_config(config: Any = None) -> dict[str, Any]:
    if config is None:
        config = {}
    if not isinstance(config, dict):
        raise RetailDatasetError("Dataset preparation options must be a JSON object.")
    bins = {**BASE_CONFIG["bins"]}
    supplied_bins = config.get("bins", {})
    if not isinstance(supplied_bins, dict):
        raise RetailDatasetError("bins must map numeric column names to bin counts.")
    for column, count in supplied_bins.items():
        if column not in BINNED_COLUMNS:
            raise RetailDatasetError(
                f"Only {', '.join(BINNED_COLUMNS)} can currently be discretized."
            )
        if isinstance(count, bool) or not isinstance(count, int) or not 2 <= count <= 10:
            raise RetailDatasetError(f"{column} bins must be an integer from 2 to 10.")
        bins[column] = count
    strategy = config.get("strategy", BASE_CONFIG["strategy"])
    if not isinstance(strategy, str) or strategy not in {"quantile", "equal_width"}:
        raise RetailDatasetError("strategy must be quantile or equal_width.")
    date_features = config.get("date_features", BASE_CONFIG["date_features"])
    supported_date_features = {"month", "day_of_week"}
    if (
        not isinstance(date_features, list)
        or any(
            not isinstance(feature, str) or feature not in supported_date_features
            for feature in date_features
        )
        or len(set(date_features)) != len(date_features)
    ):
        raise RetailDatasetError(
            "date_features may contain month and day_of_week, with no duplicates."
        )
    threshold = config.get("high_value_threshold")
    if threshold is not None:
        try:
            threshold = float(threshold)
        except (TypeError, ValueError, OverflowError) as error:
            raise RetailDatasetError("high_value_threshold must be numeric.") from error
        if not np.isfinite(threshold):
            raise RetailDatasetError("high_value_threshold must be finite.")
    return {
        "bins": bins,
        "strategy": strategy,
        "date_features": list(date_features),
        "high_value_threshold": threshold,
    }


class RetailDataset:
    """Read the default retail CSV and prepare discrete records on demand."""

    def __init__(self, path: str | Path):
        self.path = Path(path)

    def load(self) -> pd.DataFrame:
        try:
            frame = pd.read_csv(self.path, dtype={"Customer ID": "string"})
        except (OSError, UnicodeDecodeError, pd.errors.ParserError, ValueError) as error:
            raise RetailDatasetError(f"Could not load retail dataset: {error}") from error
        if frame.columns.duplicated().any():
            raise RetailDatasetError("The retail CSV contains duplicate column names.")
        missing_columns = [name for name in REQUIRED_COLUMNS if name not in frame.columns]
        if missing_columns:
            raise RetailDatasetError(
                f"The retail CSV is missing required columns: {', '.join(missing_columns)}."
            )
        if frame.empty:
            raise RetailDatasetError("The retail CSV contains no transaction rows.")
        return frame

    def prepare(self, config: Any = None) -> dict[str, Any]:
        options = normalize_config(config)
        frame = self.load()
        raw_numeric: dict[str, pd.Series] = {}
        invalid_counts: dict[str, int] = {}
        for column in ("Age", "Quantity", "Price per Unit", "Total Amount"):
            original = frame[column]
            numeric = pd.to_numeric(original, errors="coerce").astype(float)
            invalid = original.notna() & numeric.isna()
            invalid |= ~np.isfinite(numeric.fillna(0))
            if column in {"Age", "Price per Unit", "Total Amount"}:
                invalid |= numeric < 0
            elif column == "Quantity":
                invalid |= (numeric < 1) | (numeric % 1 != 0)
            invalid_counts[column] = int(invalid.sum())
            raw_numeric[column] = numeric.mask(invalid)

        model_columns: dict[str, pd.Series] = {}
        variable_sources: dict[str, tuple[str, str, int]] = {}

        for column in ("Gender", "Product Category"):
            values = frame[column].astype("string").str.strip()
            blank = values.eq("").fillna(False)
            invalid_counts[column] = int(blank.sum())
            values = values.mask(blank, pd.NA).fillna("Missing")
            model_columns["Gender" if column == "Gender" else "ProductCategory"] = values.astype(str)
            variable_sources["Gender" if column == "Gender" else "ProductCategory"] = (
                column, "categorical", int(values.eq("Missing").sum())
            )

        for source, variable_name in BINNED_COLUMNS.items():
            binned, states = self._discretize(
                raw_numeric[source], options["bins"][source], options["strategy"], source
            )
            model_columns[variable_name] = binned
            missing_count = int(raw_numeric[source].isna().sum())
            variable_sources[variable_name] = (source, "discretized", missing_count)

        quantity = raw_numeric["Quantity"]
        quantity_states = sorted(
            {str(int(value)) for value in quantity.dropna().tolist()},
            key=lambda value: int(value),
        )
        if len(quantity_states) > 20:
            raise RetailDatasetError(
                "Quantity has more than 20 distinct values; continuous Quantity "
                "needs a discretization option before it can be modeled."
            )
        model_columns["Quantity"] = quantity.map(
            lambda value: str(int(value)) if pd.notna(value) else "Missing"
        )
        variable_sources["Quantity"] = (
            "Quantity", "discrete_numeric", int(quantity.isna().sum())
        )

        try:
            parsed_dates = pd.to_datetime(frame["Date"].astype("string"), errors="coerce")
        except (TypeError, ValueError) as error:
            raise RetailDatasetError(f"Could not parse retail Date values: {error}") from error
        raw_dates = frame["Date"]
        invalid_counts["Date"] = int((raw_dates.notna() & parsed_dates.isna()).sum())
        if "month" in options["date_features"]:
            model_columns["Month"] = parsed_dates.dt.month.map(
                lambda value: f"{int(value):02d}" if pd.notna(value) else "Missing"
            )
            variable_sources["Month"] = (
                "Date", "date_derived", int(parsed_dates.isna().sum())
            )
        if "day_of_week" in options["date_features"]:
            model_columns["DayOfWeek"] = parsed_dates.dt.day_name().fillna("Missing")
            variable_sources["DayOfWeek"] = (
                "Date", "date_derived", int(parsed_dates.isna().sum())
            )

        totals = raw_numeric["Total Amount"]
        valid_totals = totals.dropna()
        if valid_totals.empty:
            raise RetailDatasetError("Total Amount has no valid numeric values.")
        threshold = options["high_value_threshold"]
        if threshold is None:
            threshold = float(valid_totals.median())
        model_columns["HighValue"] = totals.map(
            lambda value: "high" if pd.notna(value) and value >= threshold
            else "not_high" if pd.notna(value)
            else "Missing"
        )
        variable_sources["HighValue"] = (
            "Total Amount", "derived_binary", int(totals.isna().sum())
        )

        records_frame = pd.DataFrame(model_columns, index=frame.index)
        variables = []
        for name, values in model_columns.items():
            source, variable_type, missing_count = variable_sources[name]
            counts = values.value_counts(dropna=False)
            states = [str(state) for state in counts.index.tolist()]
            if len(states) < 2:
                raise RetailDatasetError(
                    f"{name} has fewer than two observed states and cannot be modeled."
                )
            if len(states) > 20:
                raise RetailDatasetError(
                    f"{name} has more than 20 states and cannot be modeled as discrete."
                )
            variables.append({
                "name": name,
                "source_column": source,
                "variable_type": variable_type,
                "states": states,
                "counts": {str(state): int(count) for state, count in counts.items()},
                "missing_count": missing_count,
            })

        deterministic = self._deterministic_check(
            raw_numeric["Quantity"],
            raw_numeric["Price per Unit"],
            raw_numeric["Total Amount"],
        )
        raw_preview = frame.head(10).astype(object).where(pd.notna(frame.head(10)), None)
        model_preview = records_frame.head(10).to_dict(orient="records")
        schema = []
        for column in frame.columns:
            if column in IDENTIFIER_COLUMNS:
                kind = "identifier_excluded"
            elif column == "Date":
                kind = "date"
            elif column in {"Age", "Quantity", "Price per Unit", "Total Amount"}:
                kind = "numeric"
            else:
                kind = "categorical"
            raw_values = frame[column]
            schema.append({
                "name": str(column),
                "type": kind,
                "missing_count": int(raw_values.isna().sum()),
                "invalid_count": invalid_counts.get(str(column), 0),
                "unique_values": int(raw_values.nunique(dropna=True)),
            })
        return {
            "dataset": "retail",
            "name": "Retail sales transactions",
            "rows": int(len(frame)),
            "columns": schema,
            "variables": variables,
            "config": {**options, "high_value_threshold": threshold},
            "preview": self._records_for_json(raw_preview.to_dict(orient="records")),
            "prepared_preview": self._records_for_json(model_preview),
            "records": self._records_for_json(records_frame.to_dict(orient="records")),
            "identifiers_excluded": sorted(IDENTIFIER_COLUMNS),
            "deterministic_relationship": deterministic,
        }

    @staticmethod
    def _discretize(
        values: pd.Series, bins: int, strategy: str, column: str
    ) -> tuple[pd.Series, list[str]]:
        valid = values.dropna()
        if valid.nunique() < 2:
            raise RetailDatasetError(
                f"{column} needs at least two distinct valid values to discretize."
            )
        if strategy == "quantile":
            try:
                _, edges = pd.qcut(
                    valid, q=bins, labels=False, retbins=True, duplicates="drop"
                )
            except (TypeError, ValueError) as error:
                raise RetailDatasetError(f"Could not discretize {column}: {error}") from error
        else:
            edges = np.linspace(float(valid.min()), float(valid.max()), bins + 1)
            edges = np.unique(edges)
        if len(edges) < 3:
            edges = np.linspace(float(valid.min()), float(valid.max()), min(bins, valid.nunique()) + 1)
            edges = np.unique(edges)
        if len(edges) < 3:
            raise RetailDatasetError(
                f"{column} has too few distinct values for two or more bins."
            )
        try:
            codes = pd.cut(values, bins=edges, labels=False, include_lowest=True)
        except (TypeError, ValueError) as error:
            raise RetailDatasetError(f"Could not discretize {column}: {error}") from error
        labels = []
        for index, (lower, upper) in enumerate(zip(edges[:-1], edges[1:]), start=1):
            labels.append(f"Q{index} [{lower:g}, {upper:g}]")
        result = pd.Series("Missing", index=values.index, dtype="object")
        for index, label in enumerate(labels):
            result.loc[codes == index] = label
        return result, labels

    @staticmethod
    def _deterministic_check(
        quantity: pd.Series, price: pd.Series, total: pd.Series
    ) -> dict[str, Any]:
        valid = quantity.notna() & price.notna() & total.notna()
        predicted_total = quantity[valid] * price[valid]
        observed_total = total[valid]
        matches = np.isclose(
            predicted_total.to_numpy(dtype=float),
            observed_total.to_numpy(dtype=float),
            rtol=1e-8,
            atol=1e-8,
        )
        return {
            "equation": "Total Amount = Quantity × Price per Unit",
            "valid_rows": int(valid.sum()),
            "matching_rows": int(matches.sum()),
            "mismatch_rows": int((~matches).sum()),
            "holds_for_all_valid_rows": bool(matches.all()) if len(matches) else False,
            "interpretation": (
                "This is a deterministic data relationship, not evidence that a learned "
                "graph edge is causal."
            ),
        }

    @staticmethod
    def _records_for_json(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
        def json_value(value: Any) -> Any:
            if value is None or value is pd.NA:
                return None
            if isinstance(value, (pd.Timestamp, np.datetime64)):
                return pd.Timestamp(value).isoformat()
            if pd.isna(value):
                return None
            return value.item() if hasattr(value, "item") else value

        output = []
        for record in records:
            output.append({
                str(key): json_value(value)
                for key, value in record.items()
            })
        return output


def empirical_distribution(
    records: list[dict[str, Any]],
    variables: list[dict[str, Any]],
    query: str,
    evidence: dict[str, str] | None = None,
) -> dict[str, Any]:
    if evidence is None:
        evidence = {}
    if not isinstance(evidence, dict):
        raise RetailDatasetError("Evidence must map variable names to states.")
    state_map = {variable["name"]: variable["states"] for variable in variables}
    if query not in state_map:
        raise RetailDatasetError(f"Unknown empirical query variable: {query}.")
    if any(name not in state_map for name in evidence):
        raise RetailDatasetError("Evidence contains an unknown prepared variable.")
    for name, state in evidence.items():
        if str(state) not in state_map[name]:
            raise RetailDatasetError(f"Unknown state {state!r} for {name}.")
    selected = [
        row for row in records
        if all(str(row[name]) == str(state) for name, state in evidence.items())
    ]
    if not selected:
        raise RetailDatasetError("No retail rows match the selected evidence.")
    counts = Counter(str(row[query]) for row in selected)
    return {
        "query": query,
        "states": state_map[query],
        "probabilities": [counts.get(state, 0) / len(selected) for state in state_map[query]],
        "observations": len(selected),
        "counts": {state: counts.get(state, 0) for state in state_map[query]},
        "evidence": evidence,
        "source": "observed retail dataset frequencies",
    }


def conditional_mutual_information(
    records: list[dict[str, Any]], first: str, second: str, conditioned: str
) -> float:
    """Compute I(first; second | conditioned) in bits from transaction counts."""
    for variable in (first, second, conditioned):
        if any(variable not in row for row in records):
            raise RetailDatasetError(f"Unknown variable in independence check: {variable}.")
    total = len(records)
    joint = Counter(
        (row[first], row[second], row[conditioned]) for row in records
    )
    first_conditioned = Counter((row[first], row[conditioned]) for row in records)
    second_conditioned = Counter((row[second], row[conditioned]) for row in records)
    conditioned_counts = Counter(row[conditioned] for row in records)
    information = 0.0
    for (first_state, second_state, condition_state), count in joint.items():
        numerator = count * conditioned_counts[condition_state]
        denominator = (
            first_conditioned[(first_state, condition_state)]
            * second_conditioned[(second_state, condition_state)]
        )
        information += (count / total) * log(numerator / denominator, 2)
    return float(information)


def build_retail_factor_model(
    variables: list[dict[str, Any]],
    records: list[dict[str, Any]],
    edges: list[list[str]],
    *,
    model_type: str = "markov_random_field",
    smoothing: float = 1.0,
) -> dict[str, Any]:
    """Build pairwise retail potentials from smoothed observed association ratios."""
    if model_type not in {"markov_random_field", "factor_graph"}:
        raise RetailDatasetError("Factor models must be markov_random_field or factor_graph.")
    if not variables or not records:
        raise RetailDatasetError("Select variables and transaction rows for a factor model.")
    if not np.isfinite(smoothing) or smoothing < 0:
        raise RetailDatasetError("Factor smoothing must be finite and non-negative.")
    names = [variable["name"] for variable in variables]
    states = {variable["name"]: variable["states"] for variable in variables}
    if len(set(names)) != len(names):
        raise RetailDatasetError("Factor-model variables cannot be duplicated.")
    if any(any(name not in record for name in names) for record in records):
        raise RetailDatasetError("Factor-model records do not match selected variables.")
    encoded = {
        name: {state: index for index, state in enumerate(states[name])}
        for name in names
    }
    columns = {
        name: np.asarray([encoded[name][str(row[name])] for row in records], dtype=int)
        for name in names
    }
    factors = []
    for name in names:
        counts = np.full(len(states[name]), float(smoothing))
        np.add.at(counts, columns[name], 1.0)
        probabilities = counts / counts.sum()
        factors.append({"variables": [name], "values": probabilities.tolist()})

    seen_edges = set()
    for edge in edges:
        if (
            not isinstance(edge, list)
            or len(edge) != 2
            or any(name not in states for name in edge)
            or edge[0] == edge[1]
        ):
            raise RetailDatasetError("Each factor edge must connect two different selected variables.")
        canonical = tuple(sorted(edge))
        if canonical in seen_edges:
            raise RetailDatasetError("Factor edges cannot be duplicated or reversed.")
        seen_edges.add(canonical)
        first, second = edge
        shape = (len(states[first]), len(states[second]))
        if prod(shape) > 100_000:
            raise RetailDatasetError("A pairwise factor may contain at most 100,000 assignments.")
        counts = np.full(shape, float(smoothing))
        np.add.at(counts, (columns[first], columns[second]), 1.0)
        joint = counts / counts.sum()
        first_marginal = joint.sum(axis=1, keepdims=True)
        second_marginal = joint.sum(axis=0, keepdims=True)
        potential = joint / (first_marginal * second_marginal)
        factors.append({
            "variables": [first, second],
            "values": potential.tolist(),
        })
    if len(factors) > 100:
        raise RetailDatasetError("The factor model may contain at most 100 factors.")
    model = {
        "name": "Retail transaction factor model",
        "type": model_type,
        "variables": variables,
        "edges": [],
        "factors": factors,
    }
    GraphicalModel(model)
    return model


def build_retail_exercises(prepared: dict[str, Any]) -> list[dict[str, Any]]:
    records, variables = prepared["records"], prepared["variables"]
    variable_map = {variable["name"]: variable for variable in variables}
    gender = variable_map["Gender"]["states"]
    gender_state = "Female" if "Female" in gender else gender[0]
    age_variable = variable_map["AgeGroup"]
    age_state = max(age_variable["states"], key=lambda state: age_variable["counts"][state])
    category_variable = variable_map["ProductCategory"]
    category_state = (
        "Electronics" if "Electronics" in category_variable["states"]
        else max(category_variable["states"], key=lambda state: category_variable["counts"][state])
    )
    matching_category = [
        row for row in records if row["ProductCategory"] == category_state
    ]
    quantity_counts = Counter(row["Quantity"] for row in matching_category)
    quantity_state = max(quantity_counts, key=quantity_counts.get)

    def exercise(
        exercise_id: str,
        title: str,
        query: str,
        evidence: dict[str, str],
        explanation: str,
    ) -> dict[str, Any]:
        return {
            "id": exercise_id,
            "title": title,
            "query": query,
            "evidence": evidence,
            "result": empirical_distribution(records, variables, query, evidence),
            "explanation": explanation,
        }

    base = empirical_distribution(records, variables, "ProductCategory")
    given_gender = empirical_distribution(
        records, variables, "ProductCategory", {"Gender": gender_state}
    )
    given_gender_and_age = empirical_distribution(
        records,
        variables,
        "ProductCategory",
        {"Gender": gender_state, "AgeGroup": age_state},
    )
    mutual_information = conditional_mutual_information(
        records, "Gender", "ProductCategory", "AgeGroup"
    )
    return [
        exercise(
            "category-prior",
            "Product category probabilities",
            "ProductCategory",
            {},
            "Empirical category frequencies across all valid transaction rows.",
        ),
        exercise(
            "category-given-gender",
            "Product category given gender",
            "ProductCategory",
            {"Gender": gender_state},
            "Conditional frequencies among transactions with the selected gender.",
        ),
        exercise(
            "category-given-age",
            "Product category given age group",
            "ProductCategory",
            {"AgeGroup": age_state},
            "Conditional frequencies among transactions in the selected age band.",
        ),
        exercise(
            "quantity-given-category",
            "Quantity given product category",
            "Quantity",
            {"ProductCategory": category_state},
            "Observed quantity distribution within the selected category.",
        ),
        exercise(
            "high-value-given-category-quantity",
            "High-value probability given category and quantity",
            "HighValue",
            {"ProductCategory": category_state, "Quantity": quantity_state},
            "HighValue is derived from Total Amount. Price-per-unit is deliberately "
            "not used with Quantity because their product deterministically gives Total Amount.",
        ),
        {
            "id": "before-after-evidence",
            "title": "Compare probabilities before and after evidence",
            "query": "ProductCategory",
            "before": base,
            "after": given_gender,
            "evidence": {"Gender": gender_state},
            "explanation": (
                "The first distribution uses all transactions; the second conditions on "
                f"Gender={gender_state}. This describes association, not causation."
            ),
        },
        {
            "id": "conditional-independence",
            "title": "Conditioning and empirical independence",
            "query": "ProductCategory",
            "before": given_gender,
            "after": given_gender_and_age,
            "evidence": {"Gender": gender_state, "AgeGroup": age_state},
            "conditional_mutual_information_bits": mutual_information,
            "explanation": (
                "Compare P(ProductCategory | Gender) with P(ProductCategory | Gender, AgeGroup). "
                "Conditional mutual information I(Gender; ProductCategory | AgeGroup) is "
                "computed from transaction counts; nonzero association does not establish causality."
            ),
        },
    ]


def learn_structure_bic(
    variables: list[dict[str, Any]],
    records: list[dict[str, Any]],
    *,
    max_parents: int = 3,
    max_edges: int = 24,
) -> dict[str, Any]:
    """Greedy discrete-BIC structure search; edges are predictive, not causal claims."""
    if not 2 <= len(variables) <= 12:
        raise RetailDatasetError("Structure search supports 2 to 12 selected variables.")
    if not records:
        raise RetailDatasetError("Structure search requires transaction records.")
    names = [variable["name"] for variable in variables]
    states = {variable["name"]: variable["states"] for variable in variables}
    if any(any(name not in record for name in names) for record in records):
        raise RetailDatasetError("Structure-search records do not match selected variables.")
    if not isinstance(max_parents, int) or not 1 <= max_parents <= 5:
        raise RetailDatasetError("max_parents must be an integer from 1 to 5.")
    if not isinstance(max_edges, int) or not 1 <= max_edges <= 60:
        raise RetailDatasetError("max_edges must be an integer from 1 to 60.")
    encoded = {
        name: {state: index for index, state in enumerate(states[name])}
        for name in names
    }
    columns = {
        name: np.asarray([encoded[name][str(row[name])] for row in records], dtype=int)
        for name in names
    }

    def score(edges: list[tuple[str, str]]) -> float:
        parents = {name: [] for name in names}
        for parent, child in edges:
            parents[child].append(parent)
        total_log_likelihood = 0.0
        parameter_count = 0
        for child in names:
            family = [*parents[child], child]
            shape = tuple(len(states[name]) for name in family)
            if prod(shape) > 100_000:
                return float("-inf")
            counts = np.zeros(shape, dtype=float)
            np.add.at(counts, tuple(columns[name] for name in family), 1.0)
            parent_totals = counts.sum(axis=-1, keepdims=True)
            observed = counts > 0
            total_log_likelihood += float(
                np.sum(counts[observed] * np.log(counts[observed] / np.broadcast_to(parent_totals, shape)[observed]))
            )
            parameter_count += prod(shape[:-1]) * (shape[-1] - 1)
        return total_log_likelihood - 0.5 * parameter_count * log(len(records))

    edges: list[tuple[str, str]] = []
    current_score = score(edges)
    search_trace = []
    for _ in range(max_edges):
        best_edge = None
        best_score = current_score
        for parent in names:
            for child in names:
                if parent == child or (parent, child) in edges:
                    continue
                if sum(existing_child == child for _, existing_child in edges) >= max_parents:
                    continue
                candidate = [*edges, (parent, child)]
                try:
                    GraphicalModel({
                        "name": "structure candidate",
                        "type": "bayesian_network",
                        "variables": variables,
                        "edges": [list(edge) for edge in candidate],
                        "factors": [],
                    }, require_factors=False)
                except ValueError:
                    continue
                candidate_score = score(candidate)
                if candidate_score > best_score + 1e-9:
                    best_edge = (parent, child)
                    best_score = candidate_score
        if best_edge is None:
            break
        edges.append(best_edge)
        search_trace.append({
            "edge": list(best_edge),
            "score": best_score,
            "gain": best_score - current_score,
        })
        current_score = best_score
    return {
        "edges": [list(edge) for edge in edges],
        "bic_score": current_score,
        "search_trace": search_trace,
        "note": (
            "Greedy BIC structure search finds statistical dependencies. "
            "Learned edge directions are not causal conclusions."
        ),
    }
