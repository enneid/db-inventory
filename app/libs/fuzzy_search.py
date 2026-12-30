from sqlalchemy import ColumnElement, case, func

# similarity of a word from which it counts as found, 0-1
THRESHOLD = 0.35


def fuzzy_score(text: str | None, *columns) -> ColumnElement[float] | None:
    """How well the columns match the text, 0-1: the score of its worst matching word. None when there are no words.

    A word matches as a fragment (1), or when a similar one is in the columns ("ceder" finds CEDAR).
    Short words and the ones with digits or separators ("2.5", "ca/sw") match only as fragments:
    there a similar text means something else. Needs the pg_trgm extension.
    """
    words = (text or "").split()
    if not words: return None
    content = func.concat_ws(" ", *columns)

    def score(word: str):
        similarity = func.word_similarity(word, content) if len(word) > 2 and word.isalpha() else 0.0
        return case((content.icontains(word, autoescape=True), 1.0), else_=similarity)

    return func.least(*[score(word) for word in words])
