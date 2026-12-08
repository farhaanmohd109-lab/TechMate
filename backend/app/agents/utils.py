"""Shared parsing, deduplication, and citation utilities for IntelliDesk AI agents."""

import json
import re
from typing import Any

from app.schemas.retrieval import RetrievedSource

_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", flags=re.IGNORECASE | re.DOTALL)
_CODE_FENCE_RE = re.compile(r"```(?:json)?\s*(.*?)\s*```", flags=re.IGNORECASE | re.DOTALL)
_LEADING_NUMBER_RE = re.compile(r"^\s*\d+[\.\)]\s*")


def extract_json_object(raw_content: str) -> dict[str, Any]:
    """Strip optional reasoning tags/fences and decode a JSON object safely."""
    cleaned = _THINK_BLOCK_RE.sub("", raw_content).strip()
    fence_match = _CODE_FENCE_RE.search(cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    start_idx = cleaned.find("{")
    if start_idx == -1:
        raise ValueError("No JSON object found in LLM output.")

    decoder = json.JSONDecoder()
    parsed_obj, _ = decoder.raw_decode(cleaned[start_idx:])
    if not isinstance(parsed_obj, dict):
        raise ValueError("Decoded JSON payload is not an object.")
    return parsed_obj


def dedupe_clean_strings(items: list[str]) -> list[str]:
    """Normalize whitespace and deduplicate string items while preserving order."""
    seen: set[str] = set()
    cleaned: list[str] = []
    for item in items:
        if not isinstance(item, str):
            continue
        normalized = " ".join(item.split()).strip()
        if not normalized:
            continue
        key = normalized.lower()
        if key in seen:
            continue
        seen.add(key)
        cleaned.append(normalized)
    return cleaned


def normalize_numbered_steps(raw_steps: list[str]) -> list[str]:
    """Deduplicate step strings and normalize sequential 1., 2., ... numbering."""
    stripped_items = [
        _LEADING_NUMBER_RE.sub("", item)
        for item in raw_steps
        if isinstance(item, str)
    ]
    unique_steps = dedupe_clean_strings(stripped_items)
    return [f"{idx}. {step}" for idx, step in enumerate(unique_steps, start=1)]


def build_source_citations(sources: list[RetrievedSource]) -> list[str]:
    """Build ordered unique PDF filename and page citations."""
    seen: set[str] = set()
    citations: list[str] = []
    for src in sources:
        citation = f"{src.source_filename} (Page {src.page_number})"
        if citation not in seen:
            seen.add(citation)
            citations.append(citation)
    return citations
