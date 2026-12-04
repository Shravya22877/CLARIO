import re
from dataclasses import dataclass
from typing import Literal


SupportedLanguage = Literal["en", "kn", "hi"]


@dataclass(frozen=True)
class ApprovedFAQ:
    question: str
    answer: str
    source: str
    language: SupportedLanguage
    keywords: tuple[str, ...]


APPROVED_FAQS: tuple[ApprovedFAQ, ...] = ()


def find_approved_faqs(
    query: str,
    language: SupportedLanguage,
    entries: tuple[ApprovedFAQ, ...] = APPROVED_FAQS,
) -> tuple[ApprovedFAQ, ...]:
    query_terms = set(re.findall(r"[\w-]+", query.casefold()))

    return tuple(
        entry
        for entry in entries
        if entry.language == language
        and any(keyword.casefold() in query_terms for keyword in entry.keywords)
    )[:3]


def build_grounding_instruction(
    query: str,
    language: SupportedLanguage,
    entries: tuple[ApprovedFAQ, ...] = APPROVED_FAQS,
) -> str:
    matched_faqs = find_approved_faqs(query, language, entries)

    if not matched_faqs:
        return """
VERIFIED COLLEGE KNOWLEDGE:
No approved FAQ or verified college source matches this question. Explicitly
say that you cannot verify the college-specific information. Put safe,
non-policy advice under "General troubleshooting" and identify anything that
requires confirmation from college administration. Do not infer rules,
deadlines, amounts, eligibility, or procedures.
"""

    faq_context = "\n".join(
        (
            f"- Approved source: {faq.source}\n"
            f"  Question: {faq.question}\n"
            f"  Verified answer: {faq.answer}"
        )
        for faq in matched_faqs
    )
    return f"""
VERIFIED COLLEGE KNOWLEDGE:
Use only the following directly relevant, approved entries as verified
college-specific information. Identify their source. Keep all other suggestions
under "General troubleshooting", and state when additional details require
confirmation from college administration.
{faq_context}
"""
