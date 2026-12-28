# LiveWar data notes

## Scope and clocks

The catalog combines recent organized violence series with separately reviewed developing episodes. The UCDP selection groups related state-based conflicts with at least 25 recorded fatalities in the current selection year and activity in the closing months of the available release, plus selected non-state campaigns. See [selection logic](../scripts/catalog.py), the [catalog](../data/conflicts/catalog.json), [developing episodes](../data/conflicts/emerging.json) and [coverage gaps](../public/history/coverage.json). This is a monitored set. Omitted episodes and late reporting remain possible.

The clock uses a sourced UTC anchor. Day-only anchors begin at 00:00 UTC. An approximate start reflects a dataset convention or a selected phase of conflict. Replay never fills a gap in the reporting with simulated attacks.

- [Cuba](../public/history/cuba.json) uses the start reported by [CBS News](https://www.cbsnews.com/news/cuba-us-military-strikes/). The [Cuban account](https://www.canalcaribe.icrt.cu/cuba-denuncia-ataque-de-aviones-militares-estadounidenses-contra-instalacion-de-las-far/) and [Associated Press](https://apnews.com/article/31f06da8fbbb543007301cf1b18bf8d1) provide separate perspectives. Statements do not establish the underlying allegations.
- [Venezuela](../data/historical/venezuela.ts) covers one UTC calendar day, 3 January 2026. The US operational window runs from authorization to departure over water, 03:46–08:29 UTC. It is not a measure of continuous combat or of the broader political crisis. See the [US briefing](https://www.govinfo.gov/content/pkg/DCPD-202600003/html/DCPD-202600003.htm), [RTVE](https://www.rtve.es/noticias/20260103/mapas-imagenes-asi-fue-operacion-captura-maduro-ataque-venezuela/16881734.shtml) and [United Nations](https://venezuela.un.org/es/307995-declaraciones-del-secretario-general-ante-el-consejo-de-seguridad-sobre-venezuela).
- [Gulf War and Falklands / Malvinas War](../data/historical/campaigns.ts) use selected milestones with sources attached to each event. Campaign paths and control polygons are generalized reconstructions. Orion Strait is fictional.

## Event records

[Uppsala Conflict Data Program](https://ucdp.uu.se/downloads/) GED and UCDP/PRIO Armed Conflict Dataset 26.1, with provisional UCDP Candidate records for January–November 2026. Data licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [builder](../scripts/catalog.py) groups conflicts, codes event labels, rounds locations to a quarter degree and compresses records. No endorsement is implied. Cite the applicable release and publications when reusing the files under public/history.

- Sundberg, Ralph and Erik Melander (2013). Introducing the UCDP Georeferenced Event Dataset. Journal of Peace Research 50(4).
- Hegre, Håvard, Mihai Croicu, Kristine Eck and Stina Högbladh (2020). Introducing the UCDP Candidate Events Dataset. Research & Politics.
- Gleditsch, Nils Petter, Peter Wallensteen, Mikael Eriksson, Margareta Sollenberg and Håvard Strand (2002). Armed Conflict 1946–2001. A New Dataset. Journal of Peace Research 39(5).
- Davies, Shawn, Therése Pettersson and Magnus Öberg (2026). [Organized violence 1989–2025, and violent political protests](https://doi.org/10.1093/jopres/xjag046). Journal of Peace Research.

## Territory and cartography

[VIINA 2.0](https://github.com/zhukovyuri/VIINA) by Yuri Zhukov and Natalie Ayers (2023) provides dated estimates of territorial control in Ukraine. The independent [derived database](../public/territory/ukraine.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Cells are grouped, generalized and sampled by [the build script](../scripts/viina.py). Unobserved intervals hold the prior frame. Estimates imply no legal determination or recognition of a boundary.

Earth imagery combines NASA Earth Observatory Blue Marble Next Generation (July 2004) and Black Marble (2016). [Image sources and reprojection](../scripts/tiles.mjs). Boundaries and city data use [Natural Earth](https://www.naturalearthdata.com/), public domain. Regional shaded relief uses [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/). See [full provider credits](../public/licenses/terrain.md). Elevations, light patterns and city positions are visual context.

Modern street detail uses [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Browsers request visible vector tiles directly from OpenFreeMap when zoomed into a region. Present-day streets provide orientation only. An event marker represents a reported area even at block-level zoom.

[Inter](../public/fonts/OFL.txt) is under the SIL Open Font License. [Flag icons](../public/licenses/flag-icons.txt) retain their MIT license. See [Geowatch notices](../public/licenses/Geowatch-NOTICE.txt) and [Apache 2.0](../public/licenses/geowatch-Apache-2.0.txt) for sibling project assets. The military models and sprite sheets are generated from the Blender sources in this project.

## News

[The source registry](../worker/ingestion/sources.ts) identifies original feeds, languages and publisher perspectives. A perspective label describes the outlet. It does not imply the outlet speaks for every party. Feed headlines remain attributable to their publishers. R2 holds normalized records and source links. Full articles and private subscription addresses are excluded from those snapshots.

GDELT event exports are secondary signals. ACLED access requires separately approved credentials and appropriate publication rights. Structured data does not independently confirm an underlying news article. Source checks, extracted events, and forecasts have separate timestamps.

## Brand credit

The [Tokens4Humanity](https://tokens4humanity.com/) wordmark in `public/tokens.webp` comes from the organization's Geowatch project. The software license does not grant rights to the wordmark.
