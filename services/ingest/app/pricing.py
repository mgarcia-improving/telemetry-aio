from __future__ import annotations


# (input_price_per_1M_tokens, output_price_per_1M_tokens)
MODEL_PRICING: dict[str, tuple[float, float]] = {
    # Claude 4.6
    "claude-opus-4-6": (15.0, 75.0),
    "claude-sonnet-4-6": (3.0, 15.0),
    # Claude 4.5
    "claude-sonnet-4-5": (3.0, 15.0),
    "claude-haiku-4-5": (0.80, 4.0),
    # Claude 4
    "claude-opus-4": (15.0, 75.0),
    "claude-sonnet-4": (3.0, 15.0),
    # Claude 3.7
    "claude-3-7-sonnet": (3.0, 15.0),
    # Claude 3.5
    "claude-3-5-sonnet": (3.0, 15.0),
    "claude-3-5-haiku": (0.80, 4.0),
    # Claude 3
    "claude-3-opus": (15.0, 75.0),
    "claude-3-sonnet": (3.0, 15.0),
    "claude-3-haiku": (0.25, 1.25),
    # OpenAI
    "gpt-4o": (2.50, 10.0),
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4-turbo": (10.0, 30.0),
    "o3": (10.0, 40.0),
    "o3-mini": (1.10, 4.40),
    "o4-mini": (1.10, 4.40),
    # Google
    "gemini-2.5-pro": (1.25, 10.0),
    "gemini-2.5-flash": (0.15, 0.60),
    "gemini-2.0-flash": (0.10, 0.40),
}


def calculate_cost(model: str, input_tokens: int, output_tokens: int) -> float | None:
    """Calculate cost in USD from model name and token counts.

    Uses exact match first, then prefix match for versioned model names
    (e.g., "claude-opus-4-6-20260410" matches "claude-opus-4-6").
    Returns None if model is not in the pricing table.
    """
    pricing = MODEL_PRICING.get(model)
    if not pricing:
        for prefix, prices in MODEL_PRICING.items():
            if model.startswith(prefix):
                pricing = prices
                break
    if not pricing:
        return None
    input_price, output_price = pricing
    return round((input_tokens * input_price + output_tokens * output_price) / 1_000_000, 6)
