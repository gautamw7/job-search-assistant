"""Step 1 of removing Adzuna: no search, no preview entries. Data and keys stay."""

from app.services.jobsearch import pipeline
from app.services.jobsearch.profile import SearchProfile
from app.services.jobsearch.sources import ALL_SOURCES
from app.services.jobsearch.sources.apify import ApifyLinkedInSource


def test_adzuna_is_not_a_search_source():
    assert ApifyLinkedInSource in ALL_SOURCES
    assert all(cls.__name__ != "AdzunaSource" for cls in ALL_SOURCES)


def test_preview_lists_no_adzuna_searches():
    profile = SearchProfile(titles=["Data Analyst"], countries=["in", "de"])
    out = pipeline.preview(profile)
    sources = {s["source"] for s in out["searches"]}
    assert sources == {"linkedin"}
    assert len(out["searches"]) == 2  # one LinkedIn search per country
