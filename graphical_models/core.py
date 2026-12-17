"""Exact and approximate inference for discrete probabilistic graphical models."""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from itertools import product
from math import prod
from typing import Any

import numpy as np


@dataclass
class Factor:
    variables: tuple[str, ...]
    values: np.ndarray


class GraphicalModel:
    """Validated discrete Bayesian network, Markov network, or factor graph."""

    model_types = {"bayesian_network", "markov_random_field", "factor_graph"}

    def __init__(self, spec: dict[str, Any], *, require_factors: bool = True):
        if not isinstance(spec, dict):
            raise ValueError("A model must be a JSON object.")
        self.name = str(spec.get("name", "Untitled graphical model"))[:100]
        self.model_type = spec.get("type")
        if self.model_type not in self.model_types:
            raise ValueError(
                "type must be bayesian_network, markov_random_field, or factor_graph."
            )
        raw_variables = spec.get("variables")
        if not isinstance(raw_variables, list) or not 1 <= len(raw_variables) <= 40:
            raise ValueError("Define between 1 and 40 variables and their states.")
        self.states: dict[str, list[str]] = {}
        for variable in raw_variables:
            if not isinstance(variable, dict):
                raise ValueError("Each variable must have a name and a states list.")
            name, states = variable.get("name"), variable.get("states")
            if (
                not isinstance(name, str)
                or not name.strip()
                or len(name) > 80
                or name in self.states
            ):
                raise ValueError("Variable names must be non-empty and unique.")
            if (
                not isinstance(states, list)
                or not 2 <= len(states) <= 20
                or any(not isinstance(state, (str, int, float, bool)) for state in states)
                or any(isinstance(state, float) and not np.isfinite(state) for state in states)
                or any(not str(state) or len(str(state)) > 50 for state in states)
                or len({str(state) for state in states}) != len(states)
            ):
                raise ValueError(f"{name} must have 2 to 20 unique discrete states.")
            self.states[name] = [str(state) for state in states]
        self.cardinalities = {name: len(states) for name, states in self.states.items()}

        raw_edges = spec.get("edges", [])
        if not isinstance(raw_edges, list):
            raise ValueError("edges must be a list of [parent, child] pairs.")
        self.edges: list[tuple[str, str]] = []
        for edge in raw_edges:
            if (
                not isinstance(edge, list)
                or len(edge) != 2
                or any(node not in self.states for node in edge)
                or edge[0] == edge[1]
            ):
                raise ValueError("Each edge must connect two different defined variables.")
            pair = (str(edge[0]), str(edge[1]))
            if pair in self.edges:
                raise ValueError("Duplicate directed edges are not allowed.")
            self.edges.append(pair)
        if self.model_type != "bayesian_network" and self.edges:
            raise ValueError("Directed edges are only valid for Bayesian networks.")
        self.parents = {name: [] for name in self.states}
        self.children = {name: [] for name in self.states}
        for parent, child in self.edges:
            self.parents[child].append(parent)
            self.children[parent].append(child)
        self._validate_acyclic()

        raw_factors = spec.get("factors", [])
        if not isinstance(raw_factors, list):
            raise ValueError("factors must be a list.")
        if len(raw_factors) > 100:
            raise ValueError("A model may contain at most 100 factors.")
        if require_factors and not raw_factors:
            raise ValueError("Define at least one factor.")
        self.factors: list[Factor] = []
        for raw in raw_factors:
            self.factors.append(self._parse_factor(raw))
        if self.model_type == "bayesian_network" and raw_factors:
            self._validate_cpds()
        self.spec = {
            "name": self.name,
            "type": self.model_type,
            "variables": [
                {"name": name, "states": states}
                for name, states in self.states.items()
            ],
            "edges": [list(edge) for edge in self.edges],
            "factors": [
                {"variables": list(factor.variables), "values": factor.values.tolist()}
                for factor in self.factors
            ],
        }

    def _parse_factor(self, raw: Any) -> Factor:
        if not isinstance(raw, dict):
            raise ValueError("Each factor must contain variables and values.")
        names = raw.get("variables")
        if (
            not isinstance(names, list)
            or not names
            or any(not isinstance(name, str) for name in names)
            or len(set(names)) != len(names)
            or any(name not in self.states for name in names)
        ):
            raise ValueError("Factor variables must be a non-empty list of unique variables.")
        expected_shape = tuple(self.cardinalities[name] for name in names)
        if prod(expected_shape) > 100_000:
            raise ValueError("A factor may contain at most 100,000 assignments.")
        try:
            values = np.asarray(raw.get("values"), dtype=float)
        except (TypeError, ValueError) as error:
            raise ValueError("Factor values must be numeric.") from error
        if values.shape != expected_shape:
            raise ValueError(
                f"Factor over {names} must have shape {expected_shape}."
            )
        if not np.isfinite(values).all() or np.any(values < 0):
            raise ValueError("Factor values must be finite and non-negative.")
        return Factor(tuple(names), values)

    def _validate_acyclic(self) -> None:
        indegree = {name: len(parents) for name, parents in self.parents.items()}
        queue = deque(name for name, degree in indegree.items() if degree == 0)
        visited = 0
        while queue:
            parent = queue.popleft()
            visited += 1
            for child in self.children[parent]:
                indegree[child] -= 1
                if indegree[child] == 0:
                    queue.append(child)
        if visited != len(self.states):
            raise ValueError("Bayesian network edges must form a directed acyclic graph.")

    def _validate_cpds(self) -> None:
        found: dict[str, Factor] = {}
        for factor in self.factors:
            child = factor.variables[-1]
            if child in found:
                raise ValueError(f"Bayesian network has more than one CPD for {child}.")
            if set(factor.variables[:-1]) != set(self.parents[child]):
                raise ValueError(
                    f"CPD for {child} must list its parent variables before the child."
                )
            if not np.allclose(factor.values.sum(axis=-1), 1.0, atol=1e-8):
                raise ValueError(f"CPD probabilities for {child} must sum to one.")
            found[child] = factor
        missing = set(self.states) - set(found)
        if missing:
            raise ValueError(f"Missing Bayesian network CPDs for: {', '.join(sorted(missing))}.")

    def _state_index(self, variable: str, state: Any) -> int:
        try:
            return self.states[variable].index(str(state))
        except (KeyError, ValueError) as error:
            raise ValueError(
                f"Unknown state {state!r} for {variable}; choose from {self.states.get(variable, [])}."
            ) from error

    def joint_probability(self, assignment: dict[str, Any]) -> float:
        if set(assignment) != set(self.states):
            raise ValueError("A joint assignment must specify every model variable.")
        indices = {
            name: self._state_index(name, state) for name, state in assignment.items()
        }
        result = 1.0
        for factor in self.factors:
            result *= float(
                factor.values[tuple(indices[name] for name in factor.variables)]
            )
        return result

    def infer(
        self,
        query: str,
        evidence: dict[str, Any] | None = None,
        *,
        method: str = "exact",
        max_iterations: int = 100,
        tolerance: float = 1e-9,
        include_trace: bool = False,
    ) -> dict[str, Any]:
        if query not in self.states:
            raise ValueError(f"Unknown query variable: {query}.")
        if evidence is None:
            evidence = {}
        if not isinstance(evidence, dict):
            raise ValueError("evidence must be an object mapping variables to states.")
        evidence_indices = {
            name: self._state_index(name, state) for name, state in evidence.items()
        }
        if method == "exact":
            marginal = self._exact_marginal(query, evidence_indices)
            return {
                "method": "exact",
                "query": query,
                "states": self.states[query],
                "probabilities": marginal.tolist(),
            }
        if method == "belief_propagation":
            probabilities, iterations, converged, message_trace = self._belief_propagation(
                query, evidence_indices, max_iterations, tolerance, include_trace
            )
            result = {
                "method": "belief_propagation",
                "query": query,
                "states": self.states[query],
                "probabilities": probabilities.tolist(),
                "iterations": iterations,
                "converged": converged,
            }
            if include_trace:
                result["message_trace"] = message_trace
            return result
        raise ValueError("method must be exact or belief_propagation.")

    def _exact_marginal(self, query: str, evidence: dict[str, int]) -> np.ndarray:
        factors = [
            _restrict(factor, evidence) for factor in self.factors
        ]
        eliminate = [name for name in self.states if name != query and name not in evidence]
        for variable in eliminate:
            involved = [factor for factor in factors if variable in factor.variables]
            if not involved:
                continue
            factors = [factor for factor in factors if variable not in factor.variables]
            factors.append(_sum_out(_multiply(involved, self.cardinalities), variable))
        result = _multiply(factors, self.cardinalities)
        for variable in tuple(result.variables):
            if variable != query:
                result = _sum_out(result, variable)
        values = np.asarray(result.values, dtype=float).reshape(-1)
        total = values.sum()
        if not np.isfinite(total) or total <= 0:
            raise ValueError("Evidence has zero probability under this model.")
        if query in evidence:
            probabilities = np.zeros(self.cardinalities[query], dtype=float)
            probabilities[evidence[query]] = 1.0
            return probabilities
        if query not in result.variables:
            return np.full(self.cardinalities[query], 1.0 / self.cardinalities[query])
        return values / total

    def _belief_propagation(
        self,
        query: str,
        evidence: dict[str, int],
        max_iterations: int,
        tolerance: float,
        include_trace: bool,
    ) -> tuple[np.ndarray, int, bool, list[dict[str, Any]]]:
        if not isinstance(max_iterations, int) or not 1 <= max_iterations <= 1000:
            raise ValueError("max_iterations must be an integer from 1 to 1000.")
        if not np.isfinite(tolerance) or not 0 < tolerance < 1:
            raise ValueError("tolerance must be between zero and one.")
        factors = self.factors
        variable_to_factors: dict[str, list[int]] = {name: [] for name in self.states}
        for factor_index, factor in enumerate(factors):
            for variable in factor.variables:
                variable_to_factors[variable].append(factor_index)
        factor_to_variable = {
            (factor_index, variable): np.full(
                self.cardinalities[variable], 1.0 / self.cardinalities[variable]
            )
            for factor_index, factor in enumerate(factors)
            for variable in factor.variables
        }
        variable_to_factor = {
            (variable, factor_index): np.full(
                self.cardinalities[variable], 1.0 / self.cardinalities[variable]
            )
            for variable, neighbors in variable_to_factors.items()
            for factor_index in neighbors
        }
        converged = False
        message_trace = []
        for iteration in range(1, max_iterations + 1):
            next_factor_messages = {}
            for factor_index, factor in enumerate(factors):
                for target in factor.variables:
                    message = factor.values.copy()
                    for axis, variable in enumerate(factor.variables):
                        if variable == target:
                            continue
                        incoming = variable_to_factor[(variable, factor_index)]
                        shape = [1] * message.ndim
                        shape[axis] = len(incoming)
                        message *= incoming.reshape(shape)
                    axes = tuple(
                        axis for axis, variable in enumerate(factor.variables)
                        if variable != target
                    )
                    if axes:
                        message = message.sum(axis=axes)
                    next_factor_messages[(factor_index, target)] = _normalize(
                        np.asarray(message, dtype=float)
                    )
            next_variable_messages = {}
            for variable, neighbors in variable_to_factors.items():
                for target_factor in neighbors:
                    message = np.ones(self.cardinalities[variable], dtype=float)
                    if variable in evidence:
                        message[:] = 0.0
                        message[evidence[variable]] = 1.0
                    for factor_index in neighbors:
                        if factor_index != target_factor:
                            message *= next_factor_messages[(factor_index, variable)]
                    next_variable_messages[(variable, target_factor)] = _normalize(message)
            change = max(
                (
                    float(np.max(np.abs(next_factor_messages[key] - factor_to_variable[key])))
                    for key in factor_to_variable
                ),
                default=0.0,
            )
            factor_to_variable = next_factor_messages
            variable_to_factor = next_variable_messages
            if include_trace and iteration <= 20:
                message_trace.append({
                    "iteration": iteration,
                    "factor_to_variable": {
                        f"φ{factor_index + 1} → {variable}": message.tolist()
                        for (factor_index, variable), message in next_factor_messages.items()
                    },
                    "variable_to_factor": {
                        f"{variable} → φ{factor_index + 1}": message.tolist()
                        for (variable, factor_index), message in next_variable_messages.items()
                    },
                })
            if change < tolerance:
                converged = True
                break
        belief = np.ones(self.cardinalities[query], dtype=float)
        if query in evidence:
            belief[:] = 0.0
            belief[evidence[query]] = 1.0
        for factor_index in variable_to_factors[query]:
            belief *= factor_to_variable[(factor_index, query)]
        return _normalize(belief), iteration, converged, message_trace

    def partition_function(self, evidence: dict[str, Any] | None = None) -> float:
        """Return the exact sum of the factor product, optionally with evidence fixed."""
        evidence = {} if evidence is None else evidence
        if not isinstance(evidence, dict):
            raise ValueError("evidence must be an object mapping variables to states.")
        evidence_indices = {
            name: self._state_index(name, state) for name, state in evidence.items()
        }
        represented = {
            variable for factor in self.factors for variable in factor.variables
        }
        factors = [_restrict(factor, evidence_indices) for factor in self.factors]
        for variable in self.states:
            if variable in evidence_indices:
                continue
            involved = [factor for factor in factors if variable in factor.variables]
            if not involved:
                continue
            factors = [factor for factor in factors if variable not in factor.variables]
            factors.append(_sum_out(_multiply(involved, self.cardinalities), variable))
        value = float(_multiply(factors, self.cardinalities).values.item())
        for variable in set(self.states) - represented - set(evidence_indices):
            value *= self.cardinalities[variable]
        if not np.isfinite(value) or value < 0:
            raise ValueError("The partition function is not finite and non-negative.")
        return value

    def max_sum(
        self,
        query: str,
        evidence: dict[str, Any] | None = None,
        *,
        max_iterations: int = 100,
        include_trace: bool = False,
    ) -> dict[str, Any]:
        """Run log-domain max-sum message passing and return query max-marginals."""
        if query not in self.states:
            raise ValueError(f"Unknown query variable: {query}.")
        if not isinstance(max_iterations, int) or not 1 <= max_iterations <= 1000:
            raise ValueError("max_iterations must be an integer from 1 to 1000.")
        evidence = {} if evidence is None else evidence
        if not isinstance(evidence, dict):
            raise ValueError("evidence must be an object mapping variables to states.")
        evidence_indices = {
            name: self._state_index(name, state) for name, state in evidence.items()
        }
        log_factors = [
            np.where(factor.values > 0, np.log(np.maximum(factor.values, 1e-300)), -np.inf)
            for factor in self.factors
        ]
        variable_to_factors: dict[str, list[int]] = {name: [] for name in self.states}
        for factor_index, factor in enumerate(self.factors):
            for variable in factor.variables:
                variable_to_factors[variable].append(factor_index)
        factor_to_variable = {
            (factor_index, variable): np.zeros(self.cardinalities[variable], dtype=float)
            for factor_index, factor in enumerate(self.factors)
            for variable in factor.variables
        }
        variable_to_factor = {
            (variable, factor_index): np.zeros(self.cardinalities[variable], dtype=float)
            for variable, neighbors in variable_to_factors.items()
            for factor_index in neighbors
        }
        message_trace = []
        converged = False
        for iteration in range(1, max_iterations + 1):
            next_factor_messages = {}
            for factor_index, factor in enumerate(self.factors):
                for target in factor.variables:
                    message = log_factors[factor_index].copy()
                    for axis, variable in enumerate(factor.variables):
                        if variable != target:
                            shape = [1] * message.ndim
                            incoming = variable_to_factor[(variable, factor_index)]
                            shape[axis] = len(incoming)
                            message += incoming.reshape(shape)
                    axes = tuple(
                        axis for axis, variable in enumerate(factor.variables)
                        if variable != target
                    )
                    if axes:
                        message = np.max(message, axis=axes)
                    message = _normalize_log_message(np.asarray(message, dtype=float))
                    next_factor_messages[(factor_index, target)] = message
            next_variable_messages = {}
            for variable, neighbors in variable_to_factors.items():
                for target_factor in neighbors:
                    message = np.zeros(self.cardinalities[variable], dtype=float)
                    if variable in evidence_indices:
                        message[:] = -np.inf
                        message[evidence_indices[variable]] = 0.0
                    for factor_index in neighbors:
                        if factor_index != target_factor:
                            message += next_factor_messages[(factor_index, variable)]
                    next_variable_messages[(variable, target_factor)] = _normalize_log_message(message)
            delta = max(
                (
                    _log_message_delta(next_factor_messages[key], factor_to_variable[key])
                    for key in factor_to_variable
                ),
                default=0.0,
            )
            factor_to_variable = next_factor_messages
            variable_to_factor = next_variable_messages
            if include_trace and iteration <= 20:
                message_trace.append({
                    "iteration": iteration,
                    "factor_to_variable": {
                        f"φ{factor_index + 1} → {variable}": _json_log_values(message)
                        for (factor_index, variable), message in next_factor_messages.items()
                    },
                    "variable_to_factor": {
                        f"{variable} → φ{factor_index + 1}": _json_log_values(message)
                        for (variable, factor_index), message in next_variable_messages.items()
                    },
                })
            if delta < 1e-9:
                converged = True
                break
        scores = np.zeros(self.cardinalities[query], dtype=float)
        if query in evidence_indices:
            scores[:] = -np.inf
            scores[evidence_indices[query]] = 0.0
        for factor_index in variable_to_factors[query]:
            scores += factor_to_variable[(factor_index, query)]
        if not np.isfinite(scores).any():
            raise ValueError("Evidence has no compatible assignment in this model.")
        result = {
            "method": "max_sum",
            "query": query,
            "states": self.states[query],
            "max_marginal_log_scores": _json_log_values(scores),
            "best_state": self.states[query][int(np.argmax(scores))],
            "iterations": iteration,
            "converged": converged,
        }
        if include_trace:
            result["message_trace"] = message_trace
        return result

    def d_separated(
        self, first: str, second: str, conditioned: list[str] | None = None
    ) -> bool:
        if self.model_type != "bayesian_network":
            raise ValueError("d-separation is defined here for Bayesian networks.")
        if conditioned is None:
            conditioned = []
        if not isinstance(conditioned, list):
            raise ValueError("conditioned must be a list of variable names.")
        if first not in self.states or second not in self.states:
            raise ValueError("Both queried nodes must exist in the Bayesian network.")
        if any(node not in self.states for node in conditioned):
            raise ValueError("Conditioned nodes must exist in the Bayesian network.")
        ancestors = {first, second, *conditioned}
        queue = deque(ancestors)
        while queue:
            node = queue.popleft()
            for parent in self.parents[node]:
                if parent not in ancestors:
                    ancestors.add(parent)
                    queue.append(parent)
        moral = {node: set() for node in ancestors}
        for child in ancestors:
            parents = [parent for parent in self.parents[child] if parent in ancestors]
            for parent in parents:
                moral[parent].add(child)
                moral[child].add(parent)
            for index, first_parent in enumerate(parents):
                for second_parent in parents[index + 1:]:
                    moral[first_parent].add(second_parent)
                    moral[second_parent].add(first_parent)
        blocked = set(conditioned) - {first, second}
        visited = {first}
        queue = deque([first])
        while queue:
            node = queue.popleft()
            if node == second:
                return False
            for neighbor in moral[node]:
                if neighbor not in blocked and neighbor not in visited:
                    visited.add(neighbor)
                    queue.append(neighbor)
        return True


def _normalize(values: np.ndarray) -> np.ndarray:
    values = np.asarray(values, dtype=float)
    total = values.sum()
    if not np.isfinite(total) or total <= 0:
        raise ValueError("Inference encountered a zero-probability distribution.")
    return values / total


def _normalize_log_message(values: np.ndarray) -> np.ndarray:
    values = np.asarray(values, dtype=float)
    finite = np.isfinite(values)
    if finite.any():
        values = values - np.max(values[finite])
    return values


def _json_log_values(values: np.ndarray) -> list[float | None]:
    return [
        float(value) if np.isfinite(value) else None
        for value in np.asarray(values).reshape(-1)
    ]


def _log_message_delta(first: np.ndarray, second: np.ndarray) -> float:
    first, second = np.asarray(first), np.asarray(second)
    if np.array_equal(first, second):
        return 0.0
    finite_first, finite_second = np.isfinite(first), np.isfinite(second)
    if np.any(finite_first != finite_second):
        return float("inf")
    if not finite_first.any():
        return 0.0
    return float(np.max(np.abs(first[finite_first] - second[finite_first])))


def _restrict(factor: Factor, evidence: dict[str, int]) -> Factor:
    names = list(factor.variables)
    values = factor.values
    for variable in tuple(names):
        if variable in evidence:
            axis = names.index(variable)
            values = np.take(values, evidence[variable], axis=axis)
            names.pop(axis)
    return Factor(tuple(names), np.asarray(values))


def _multiply(factors: list[Factor], cardinalities: dict[str, int]) -> Factor:
    if not factors:
        raise ValueError("Cannot multiply an empty set of factors.")
    variables: list[str] = []
    for factor in factors:
        variables.extend(name for name in factor.variables if name not in variables)
    if prod(cardinalities[name] for name in variables) > 100_000:
        raise ValueError("Exact inference would create a factor with over 100,000 assignments.")
    result = np.ones(tuple(cardinalities[name] for name in variables), dtype=float)
    for factor in factors:
        ordered = [name for name in variables if name in factor.variables]
        permutation = [factor.variables.index(name) for name in ordered]
        values = factor.values.transpose(permutation) if permutation != list(range(len(permutation))) else factor.values
        shape = tuple(cardinalities[name] if name in factor.variables else 1 for name in variables)
        result *= values.reshape(shape)
    return Factor(tuple(variables), result)


def _sum_out(factor: Factor, variable: str) -> Factor:
    axis = factor.variables.index(variable)
    return Factor(
        tuple(name for name in factor.variables if name != variable),
        np.asarray(factor.values.sum(axis=axis)),
    )


def learn_bayesian_network(
    structure: dict[str, Any],
    records: list[dict[str, Any]],
    smoothing: float = 1.0,
) -> dict[str, Any]:
    """Estimate discrete CPDs using maximum likelihood with additive smoothing."""
    model = GraphicalModel(structure, require_factors=False)
    if model.model_type != "bayesian_network":
        raise ValueError("Parameter learning from records currently requires a Bayesian network.")
    if not isinstance(records, list) or not records or len(records) > 100_000:
        raise ValueError("Provide between 1 and 100,000 complete training records.")
    if not np.isfinite(smoothing) or smoothing < 0:
        raise ValueError("smoothing must be finite and non-negative.")
    encoded: list[dict[str, int]] = []
    for row in records:
        if not isinstance(row, dict) or set(row) != set(model.states):
            raise ValueError("Every training record must specify every model variable.")
        encoded.append({
            name: model._state_index(name, row[name]) for name in model.states
        })
    factors = []
    for child in model.states:
        names = [*model.parents[child], child]
        shape = tuple(model.cardinalities[name] for name in names)
        counts = np.full(shape, float(smoothing))
        for row in encoded:
            counts[tuple(row[name] for name in names)] += 1.0
        totals = counts.sum(axis=-1, keepdims=True)
        if np.any(totals == 0):
            raise ValueError(
                f"Training data leaves a parent configuration of {child} unobserved; "
                "use positive smoothing."
            )
        factors.append({
            "variables": names,
            "values": (counts / totals).tolist(),
        })
    learned = {**structure, "factors": factors}
    GraphicalModel(learned)
    return learned


def all_assignments(variables: dict[str, list[str]]) -> list[dict[str, str]]:
    """Enumerate assignments for small discrete models."""
    names = list(variables)
    if prod(len(variables[name]) for name in names) > 100_000:
        raise ValueError("Joint assignment enumeration is limited to 100,000 rows.")
    return [
        dict(zip(names, values))
        for values in product(*(variables[name] for name in names))
    ]
