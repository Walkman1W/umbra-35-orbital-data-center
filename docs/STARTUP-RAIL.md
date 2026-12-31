# Roof-inspection lazy-loading candidate

Base: public commit 5d02552e6539eaa58a45d045e178ed64c9e8da0b. The 4,860,408-byte rail GLB is no longer fetched at first visit. It loads only upon entering roof inspection; the original studio render path remains eager. During the request, controls and mission time are paused, with a bilingual retry/exit panel.

Validation: Windows Edge 1440x900, fresh zh-CN browser context per visit, local HTTP server, alternating baseline and candidate, shared browser process. Metric: navigation to visible English launch Preflight after Begin mission. These are local controlled experiments, not public CDN or physical-phone benchmarks.

| Scenario | Baseline times (s) | Candidate times (s) | Median |
|---|---|---|---|
| No artificial delay | 7.566, 1.815, 1.864 | 1.921, 1.809, 1.857 | 1.864 to 1.857 |
| Inject 2 seconds only on rail request | 9.084, 3.424, 3.443 | 1.924, 1.873, 1.856 | 3.443 to 1.873 |

The first baseline is an outlier; normal local results are effectively unchanged. Under the rail-specific delayed-request stress test, startup becomes independent of the optional asset. Reduced initial asset bytes is not a measured network-transfer saving. Fresh root visits: baseline 1 rail GLB request, candidate 0.

296/296 pre-existing automated tests pass after full build. Browser cold #rail and #scan-1 work with a delayed fetch; an injected 503 allows retry and displays the loaded model; exit while loading returns to the main menu; offline single-file #rail runs without HTTP. Real screenshots inspected. Production and other optional assets are unchanged.