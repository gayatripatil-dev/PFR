
# backend/langgraph_workflow/graph.py
from langgraph.graph import StateGraph, END
from backend.langgraph_workflow.state import WorkflowState
from backend.langgraph_workflow.nodes import (
    input_validation_node,
    data_analysis_node,
    categorization_node,
    goal_prediction_node,
    strategy_generation_node,
    response_formatting_node,
)

def build_graph():
    """
    Build and compile the workflow graph once. analyze.py will call .invoke() on this.
    """
    graph = StateGraph(WorkflowState)
    graph.add_node('input_validation', input_validation_node)
    graph.add_node('data_analysis', data_analysis_node)
    graph.add_node('categorization', categorization_node)
    graph.add_node('goal_prediction', goal_prediction_node)
    graph.add_node('strategy_generation', strategy_generation_node)
    graph.add_node('response_formatting', response_formatting_node)

    graph.set_entry_point('input_validation')
    graph.add_edge('input_validation', 'data_analysis')
    graph.add_edge('data_analysis', 'categorization')
    graph.add_edge('categorization', 'goal_prediction')
    graph.add_edge('goal_prediction', 'strategy_generation')
    graph.add_edge('strategy_generation', 'response_formatting')
    graph.add_edge('response_formatting', END)
    return graph.compile()
