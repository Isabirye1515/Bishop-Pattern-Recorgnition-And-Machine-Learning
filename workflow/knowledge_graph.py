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

    @blueprint.get("/topics")
    def topics():
        graph_driver, error = driver()
        if error:
            return jsonify({"error": error}), 503
        query = """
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
        """
        try:
            with graph_driver.session() as session:
                result = [dict(record) for record in session.run(query)]
            return jsonify({"topics": result, "count": len(result)})
        except Exception as error:
            return jsonify({"error": str(error)}), 503
        finally:
            graph_driver.close()

    return blueprint
