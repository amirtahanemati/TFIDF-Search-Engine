"""Text normalization and tokenization for Persian and English text.

The exact same preprocessing pipeline is applied to both corpus documents
and user queries. No stemming and no stop-word removal are performed.
"""

from __future__ import annotations

import re

# Character translation table:
# - Arabic Yeh (U+064A) -> Persian Yeh (U+06CC)
# - Arabic Kaf (U+0643) -> Persian Kaf (U+06A9)
# - Persian digits (U+06F0..U+06F9) -> ASCII digits (0..9)
# - Arabic-Indic digits (U+0660..U+0669) -> ASCII digits (0..9)
# - Remove Arabic diacritics (U+064B..U+0652), Tatweel (U+0640), and ZWNJ (U+200C)
_CHAR_MAP: dict[int, str | None] = {
    0x064A: "\u06CC",  # Arabic Yeh -> Persian Yeh
    0x0643: "\u06A9",  # Arabic Kaf -> Persian Kaf
    0x0640: None,      # Tatweel / Kashida
    0x200C: None,      # Zero-Width Non-Joiner (ZWNJ)
}

for _cp in range(0x064B, 0x0653):  # Arabic diacritics (Fathatan .. Sukun)
    _CHAR_MAP[_cp] = None

for _idx, _cp in enumerate(range(0x06F0, 0x06FA)):  # Persian digits
    _CHAR_MAP[_cp] = str(_idx)

for _idx, _cp in enumerate(range(0x0660, 0x066A)):  # Arabic-Indic digits
    _CHAR_MAP[_cp] = str(_idx)

_TRANSLATION_TABLE = str.maketrans(_CHAR_MAP)

# Match contiguous word characters (letters and digits) while splitting on
# whitespace, punctuation, symbols, and underscores.
_TOKEN_PATTERN = re.compile(r"[^\W_]+", re.UNICODE)


def normalize(text: str) -> str:
    """Normalize Persian/Arabic characters, digits, diacritics, and case.

    Steps:
        1. Map Arabic Yeh/Kaf to Persian Yeh/Kaf.
        2. Map Persian and Arabic-Indic digits to ASCII digits.
        3. Strip diacritics (U+064B-U+0652), Tatweel (U+0640), and ZWNJ (U+200C).
        4. Lowercase Latin characters.
    """
    return text.translate(_TRANSLATION_TABLE).lower()


def tokenize(text: str) -> list[str]:
    """Normalize text and split it into tokens on whitespace and punctuation."""
    normalized = normalize(text)
    return _TOKEN_PATTERN.findall(normalized)
