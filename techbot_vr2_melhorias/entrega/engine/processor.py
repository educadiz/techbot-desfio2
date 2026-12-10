"""Façade histórica do motor — preferir engine.composition.build_reh_engine."""

from engine.composition import build_reh_engine
from engine.reh_engine import RehEngine

__all__ = ["RehEngine", "build_reh_engine"]