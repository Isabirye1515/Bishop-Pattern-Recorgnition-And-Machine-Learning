"""Read-only Flask integration with the Neo4j learning knowledge graph."""

import os

from flask import Blueprint, jsonify


def create_knowledge_graph_blueprint():
    blueprint = Blueprint("knowledge_graph", __name__, url_prefix="/api/knowledge")

    def credentials():
        return {
            "uri": os.getenv("NEO4J_URI", "bolt://localhost:7687"),
            "username": os.getenv("NEO4J_USER") or os.getenv("NEO4J_USERNAME"),
            "password": os.getenv("NEO4J_PASSWORD"),
        }

    def driver():
        try:
            from neo4j import GraphDatabase
        except ImportError:
            return None, "The Neo4j Python driver is not installed."

        config = credentials()
        if not config["uri"] or not config["username"] or not config["password"]:
            return None, "Neo4j is not configured."
        try:
            return GraphDatabase.driver(
                config["uri"],
                auth=(config["username"], config["password"]),
            ), None
        except Exception as error:
            return None, str(error)

    @blueprint.get("/status")
    def status():
        graph_driver, error = driver()
        if error:
            return jsonify({"configured": False, "connected": False, "error": error}), 503
        try:
            graph_driver.verify_connectivity()
            return jsonify({"configured": True, "connected": True})
        except Exception as error:
            return jsonify({
                "configured": True,
                "connected": False,
                "error": str(error),
            }), 503
        finally:
            graph_driver.close()

    @blueprint.get("/chapters")
    def chapters():
        graph_driver, error = driver()
        if error:
            return jsonify({"error": error}), 503
        query = """
        MATCH (chapter:Chapter)
        OPTIONAL MATCH (chapter)-[:PREREQUISITE]->(prerequisite:Chapter)
        RETURN chapter.id AS id,
               chapter.title AS title,
               chapter.number AS number,
               collect(DISTINCT prerequisite.id) AS prerequisites
        ORDER BY chapter.number
        """
        try:
            with graph_driver.session() as session:
                records = session.run(query)
                result = [dict(record) for record in records]
            return jsonify({"chapters": result, "count": len(result)})
        except Exception as error:
            return jsonify({"error": str(error)}), 503
        finally:
            graph_driver.close()

    @blueprint.get("/goals")
    def goals():
        graph_driver, error = driver()
        if error:
            return jsonify({"error": error}), 503
        query = """
        MATCH (goal:Goal)-[step_link:HAS_STEP]->(step:GuideStep)-[:OPENS]->(page:AppPage)
        RETURN goal.id AS goal_id,
               goal.title AS goal_title,
               step_link.order AS step_order,
               step.title AS step_title,
               page.route AS route
        ORDER BY goal.id, step_link.order
        """
        try:
            with graph_driver.session() as session:
                records = session.run(query)
                grouped = {}
                for record in records:
                    item = dict(record)
                    grouped.setdefault(item["goal_id"], {
                        "id": item["goal_id"],
                        "title": item["goal_title"],
                        "steps": [],
                    })
                    grouped[item["goal_id"]]["steps"].append({
                        "order": item["step_order"],
                        "title": item["step_title"],
                        "route": item["route"],
                    })
            return jsonify({"goals": list(grouped.values()), "count": len(grouped)})
        except Exception as error:
            return jsonify({"error": str(error)}), 503
        finally:
            graph_driver.close()

    return blueprint
