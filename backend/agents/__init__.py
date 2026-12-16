"""
FinCrew AI — Modular Multi-Agent Package
Exports the 7 specialised financial workflow agents and the central FinleyOrchestrator.
"""

from .crew import (
    MarketResearcherAgent,
    DataAnalystAgent,
    FactCheckerAgent,
    BullAgent,
    BearAgent,
    ReportWriterAgent,
    WatcherAgent,
    FinleyOrchestrator,
)

__all__ = [
    "MarketResearcherAgent",
    "DataAnalystAgent",
    "FactCheckerAgent",
    "BullAgent",
    "BearAgent",
    "ReportWriterAgent",
    "WatcherAgent",
    "FinleyOrchestrator",
]
