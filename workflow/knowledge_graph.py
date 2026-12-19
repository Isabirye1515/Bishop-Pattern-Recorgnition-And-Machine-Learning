"""Read-only HTTP integration with the Neo4j learning knowledge graph."""

import base64
import json
import os
import urllib.error
import urllib.request

from flask import Blueprint, jsonify


def create_knowledge_graph_blueprint():
    blueprint = Blueprint("knowledge_graph", __name__, url_prefix="/api/knowledge")

    def credentials():
        uri = os.getenv("NEO4J_HTTP_URI") or os.getenv("NEO4J_URI", "http://neo4j:7474")
        if uri.startswith("bolt://"):
            uri = "http://neo4j:7474"
        return {
            "uri": uri.rstrip("/"),
            "database": os.getenv("NEO4J_DATABASE", "neo4j"),
            "username": os.getenv("NEO4J_USER") or os.getenv("NEO4J_USERNAME"),
            "password": os.getenv("NEO4J_PASSWORD"),
        }

    def execute(statement):
        config = credentials()
        if not config["username"] or not config["password"]:
            return None, "Neo4j is not configured."

        url = f"{config['uri']}/db/{config['database']}/tx/commit"
        payload = json.dumps({
            "statements": [{
                "statement": statement,
                "parameters": {},
                "resultDataContents": ["row"],
            }]
        }).encode("utf-8")
        token = base64.b64encode(
            f"{config['username']}:{config['password']}".encode("utf-8")
        ).decode("ascii")
        request = urllib.request.Request(
            url,
            data=payload,
            method="POST",
            headers={
                "Authorization": f"Basic {token}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                body = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            return None, f"Neo4j HTTP request failed ({error.code}): {detail}"
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            return None, f"Neo4j HTTP request failed: {error}"

        for result in body.get("errors", []):
            return None, f"Neo4j query failed: {result.get('message', 'Unknown error')}"

        results = body.get("results", [])
        if not results:
            return [], None
        result = results[0]
        columns = result.get("columns", [])
        records = []
        for item in result.get("data", []):
            row = item.get("row", [])
            records.append(dict(zip(columns, row)))
        return records, None

    @blueprint.get("/status")
    def status():
        records, error = execute("RETURN 1 AS connected")
        if error:
            return jsonify({"configured": True, "connected": False, "error": error}), 503
        return jsonify({"configured": True, "connected": True})

    @blueprint.get("/chapters")
    def chapters():
        records, error = execute("""
        MATCH (chapter:Chapter)
        OPTIONAL MATCH (chapter)-[:PREREQUISITE]->(prerequisite:Chapter)
        OPTIONAL MATCH (chapter)-[:HAS_TOPIC]->(topic:Topic)
        OPTIONAL MATCH (chapter)-[:COVERS]->(concept:Concept)
        OPTIONAL MATCH (chapter)-[:USES_ALGORITHM]->(algorithm:Algorithm)
        OPTIONAL MATCH (chapter)-[:USES_TOOL]->(tool:MathTool)
        RETURN chapter.id AS id,
               chapter.title AS title,
               chapter.number AS number,
               chapter.description AS description,
               chapter.summary AS summary,
               chapter.themes AS themes,
               chapter.topics AS topics,
               chapter.mathematical_focus AS mathematical_focus,
               chapter.applications AS applications,
               chapter.objectives AS objectives,
               chapter.overview_description AS overview_description,
               chapter.theory_description AS theory_description,
               chapter.experiment_description AS experiment_description,
               chapter.assessment_description AS assessment_description,
               collect(DISTINCT {
                   id: topic.id,
                   title: topic.title,
                   theory: topic.theory,
                   python_lab: topic.python_lab,
                   experiment: topic.experiment,
                   assessment: topic.assessment,
                   overview: topic.overview,
                   key_ideas: topic.key_ideas,
                   misconceptions: topic.misconceptions,
                   examples: topic.examples,
                   connections: topic.connections
               }) AS learning_topics,
               collect(DISTINCT concept.name) AS concepts,
               collect(DISTINCT algorithm.name) AS algorithms,
               collect(DISTINCT tool.name) AS tools,
               collect(DISTINCT prerequisite.id) AS prerequisites
        ORDER BY chapter.number
        """)
        if error:
            return jsonify({"error": error}), 503
        return jsonify({"chapters": records, "count": len(records)})

    @blueprint.get("/goals")
    def goals():
        records, error = execute("""
        MATCH (goal:Goal)-[step_link:HAS_STEP]->(step:GuideStep)-[:OPENS]->(page:AppPage)
        RETURN goal.id AS goal_id,
               goal.title AS goal_title,
               step_link.order AS step_order,
               step.title AS step_title,
               step.instructions AS step_instructions,
               page.route AS route
        ORDER BY goal.id, step_link.order
        """)
        if error:
            return jsonify({"error": error}), 503

        grouped = {}
        for item in records:
            grouped.setdefault(item["goal_id"], {
                "id": item["goal_id"],
                "title": item["goal_title"],
                "steps": [],
            })
            grouped[item["goal_id"]]["steps"].append({
                "order": item["step_order"],
                "title": item["step_title"],
                "instructions": item["step_instructions"],
                "route": item["route"],
            })
        return jsonify({"goals": list(grouped.values()), "count": len(grouped)})

    @blueprint.get("/topics")
    def topics():
        records, error = execute("""
        MATCH (chapter:Chapter)-[:HAS_TOPIC]->(topic:Topic)
        RETURN topic.id AS id,
               topic.title AS title,
               topic.theory AS theory,
               topic.python_lab AS python_lab,
               topic.experiment AS experiment,
               topic.assessment AS assessment,
               topic.overview AS overview,
               topic.key_ideas AS key_ideas,
               topic.misconceptions AS misconceptions,
               topic.examples AS examples,
               topic.connections AS connections,
               chapter.id AS chapter_id,
               chapter.number AS chapter_number,
               chapter.title AS chapter_title
        ORDER BY chapter.number, topic.title
        """)
        if error:
            return jsonify({"error": error}), 503
        return jsonify({"topics": records, "count": len(records)})

    return blueprint
