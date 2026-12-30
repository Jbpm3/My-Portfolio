# About Me — Josh Bernard Magsipoc

> **Source of truth** for the portfolio's **Expertise / About** section, recruiter conversations, and technical interviews. Every skill, metric, and date below is grounded in verifiable work.

---

## Who I Am

I am **Josh Bernard Magsipoc** (`Jbpm3`), a **Computer Science undergraduate at the University of San Carlos (Cebu, Philippines)** specializing in **Data Engineering, Backend Systems, and Full-Stack Analytics Platforms**.

Most student portfolios stop at CRUD apps and notebooks. I build **production-deployed, fault-tolerant data and web systems**—complete with idempotent PostgreSQL ingestion pipelines, connection pooling, SQL injection allowlists, automated CI/CD gates, health probes, and interactive frontends. Whether ingesting gigabytes of NASA satellite radar granules or serving real-time match analytics over REST APIs, I engineer systems that are observable, reproducible, and ready for production traffic.

- **Location:** Cebu, Philippines (open to remote, hybrid, and on-site opportunities)
- **Education:** B.S. in Computer Science, University of San Carlos (*Aug 2024 – Jun 2027, Expected*)
- **Target Roles:** Data Engineer · Backend Engineer · Full-Stack Engineer · Analytics / AI Systems Engineer
- **Links:** [GitHub (`github.com/Jbpm3`)](https://github.com/Jbpm3) · Email: `joshmags12@gmail.com` · Discord: `_joexd_` · [LinkedIn](https://www.linkedin.com/in/josh-bernard-magsipoc-12b78a2b1)

---

## Where I Came From

My engineering path started in **Cebu, Philippines**, bridging hands-on industrial data work with formal computer science and infrastructure fundamentals:

1. **Early Industry Exposure (Jan 2024 – Feb 2024):** Before starting university, I completed a **Data Analytics Work Immersion** at **Knowles Corporation** (Lapu-Lapu, Philippines), analyzing electronics manufacturing datasets with Excel PivotTables and charts to deliver decision-ready visual reports.
2. **Computer Science & Systems Foundation (Aug 2024 – Jun 2027):** Enrolled in **BS Computer Science at the University of San Carlos**, grounding my practical builds in completed core CS coursework—*Data Structures & Algorithms, Algorithms & Complexity, Software Engineering, Application Development & Emerging Technologies, Mobile & Web Development, Information Management I & II, Data Analytics, Operating Systems, Information Assurance & Security, and Computer Networks*.
3. **Certified in Data & Infrastructure:** Backed my academic foundation with formal certifications in **SQL Data Engineering** (*DataCamp Associate Data Engineer in SQL*) and **Networking & Security** (*Cisco Networking Academy: CCNA Introduction to Networks; Switching, Routing, and Wireless Essentials; Introduction to Cybersecurity; Junior Cybersecurity Analyst*).
4. **Shipping Production Systems (2026 – Present):** Transitioned from analytical reporting to building and deploying full-stack data platforms, large-scale SQL analytics warehouses, and multi-developer satellite data pipelines.

---

## What I Do (Employer-Ready Value Proposition)

### 1. Production Data Engineering & PostgreSQL Architecture
I design relational schemas and ingestion pipelines built for real-world dirty data and repeated runs—not one-off scripts.
- **Idempotent ingestion at scale:** `ON CONFLICT DO UPDATE` upserts, `COALESCE` backfilling, and `RETURNING xmax` write auditing.
- **Concurrency & performance:** Thread-safe `LifoQueue` connection pooling, per-account locking, composite indexing, and 24-hour TTL caching.
- **Analytical SQL & data quality:** Multi-table joins, CTEs, window functions (`LAG()`, `DATE_TRUNC`), and automated anomaly/integrity validation across nearly 100k+ transactional records.

### 2. Backend & API Engineering
I build typed, hardened REST services with clear contracts and production observability.
- **FastAPI & Python:** Clean API design (10+ endpoints), batch external API syncing with retry/backoff handling, and `/health/ready` readiness probes.
- **Security by default:** Parameterized queries and strict SQL allowlist validation to eliminate injection vectors.
- **Testing discipline:** Automated `pytest` suites (50+ tests) wired directly into CI so regressions never reach production.

### 3. Full-Stack Product & Analytics Delivery
I own features end to end—from raw ingestion to the interface stakeholders actually use.
- **Modern web stack:** React + TypeScript + Vite frontends backed by Neon PostgreSQL and deployed on Vercel.
- **Decision dashboards:** Interactive Streamlit analytics apps turning raw SQL pipelines into self-serve operational views.

### 4. Multi-Developer CI/CD & Cloud Operations
I work like an industry teammate from day one—shipping through PRs, automated quality gates, and structured issue tracking.
- **Automated CI pipelines:** GitHub Actions running `pytest`, TypeScript type-checking, `oxlint`, and production Vite builds on every change.
- **Team workflows:** Pull request reviews, branch discipline, and Shortcut issue tracking across collaborative hackathon and product builds.

---

## Project & Experience Timeline (When I Built Everything)

| Period | Milestone / Project | Role & Stack | Verified Scope & Impact |
| --- | --- | --- | --- |
| **Jan 2024 – Feb 2024** | **Knowles Corporation** (Lapu-Lapu, Philippines) | Data Analytics Intern (Work Immersion) · *Microsoft Excel* | Analyzed electronics datasets using PivotTables and charts; produced visual summary reports of key operational findings. |
| **Aug 2024 – Jun 2027** | **University of San Carlos** (Cebu, Philippines) | B.S. in Computer Science | Completed coursework: Data Structures & Algorithms, Algorithms & Complexity, Software Engineering, Application Development & Emerging Technologies, Information Management I & II, Data Analytics, Operating Systems, Information Assurance & Security, and Computer Networks. |
| **Nov 2026** | **Hubas — NASA Space Apps 2026** | Data / Software Engineer · *Python, TypeScript, GitHub Actions* | Built Python-based **NISAR satellite** ingestion and validation workflows across **76 HDF5 granules (6.35 GB)** powering radar visualization in a team-built web app. Shipped with GitHub PRs, GitHub Actions CI/testing, and Shortcut issue tracking. |
| **Nov 2026 – Present** | **Olist Shipment Delay Analysis** | Data Engineer & Analyst · *PostgreSQL, Python, Streamlit* | Built and validated a PostgreSQL dataset of **99,441 e-commerce orders** using multi-table joins, CTEs, aggregations, and anomaly checks. Analyzed **96,470 delivered orders** to quantify a **6.77% late-delivery rate**, automated Python workflows, and deployed an interactive Streamlit dashboard. |
| **2026 – Present** | **Roshan Pit** | Full-Stack & Data Engineer · *Python, PostgreSQL, FastAPI, React, TypeScript* | Built and deployed a full-stack Dota 2 analytics platform syncing OpenDota match history in batches with retry handling and **24-hour TTL caching**. Engineered idempotent PostgreSQL upserts (`ON CONFLICT DO UPDATE`, `COALESCE` backfilling, `RETURNING xmax`), thread-safe `LifoQueue` pooling, per-account locking, and composite indexing. Designed **10 REST API endpoints** (SQL allowlist validation, parameterized queries, `LAG()`/`DATE_TRUNC` analytics) powering Overview, Heroes, Matches, and Insights views. Deployed to **Vercel + Neon PostgreSQL** with `/health/ready` probes, **50 pytest tests**, and GitHub Actions CI (`pytest`, TypeScript, `oxlint`, Vite build). |
| **2026** | **DailyDish** | Designer, Developer, Tester & Librarian (Team of 5) · *React Native, Expo, TypeScript, Gemini AI, Supabase, PostgreSQL, Clerk* | Built a cross-platform iOS & Android meal planning and nutrition tracking app uniting daily meal logging, calorie and macro recaps, reusable recipes, offline-ready sync (PowerSync + Supabase PostgreSQL), and AI-assisted nutrition estimation via Gemini. |

---

## Technical Skills Matrix

| Domain | Technologies & Practices |
| --- | --- |
| **Languages** | Python, SQL, TypeScript, JavaScript, Java, PHP, C, HTML, CSS |
| **Data & Databases** | PostgreSQL, MySQL, Psycopg 3, SQLAlchemy, pandas, NumPy, CTEs, Window Functions (`LAG()`, `DATE_TRUNC`), Composite Indexing, Idempotent Upserts, HDF5 Scientific Data |
| **Backend & APIs** | FastAPI, Node.js, REST API Design, Parameterized Queries, SQL Allowlist Validation, Connection Pooling (`LifoQueue`), Per-Account Locking, TTL Caching, Health/Readiness Probes |
| **Frontend & Analytics UI** | React, TypeScript, Vite, Streamlit |
| **DevOps, Testing & Workflow** | Git, GitHub, GitHub Actions (CI/CD), Vercel, Neon PostgreSQL, `pytest`, `oxlint`, Postman, Shortcut, Microsoft Excel |
| **Networking & Security** | CCNA Networking (Routing, Switching, Wireless), Cybersecurity Fundamentals, Threat/Vulnerability Analysis |

---

## Recruiter & Interviewer FAQ

**Q: You're still completing your BSCS degree—can you contribute to a production engineering team right now?**
Yes. My projects aren't classroom exercises: I ship deployed applications with CI/CD pipelines (GitHub Actions running `pytest`, TypeScript checks, linting, and production builds), readiness probes (`/health/ready`), parameterized/allowlisted SQL, and collaborative PR + issue-tracking workflows (GitHub PRs + Shortcut).

**Q: What is your strongest technical edge?**
The intersection of **PostgreSQL data engineering and backend systems**. I don't just write queries—I design idempotent ingestion (`ON CONFLICT DO UPDATE`, `COALESCE` backfilling, `RETURNING xmax`), manage concurrency (thread-safe connection pools, per-account locks), and expose fast analytical endpoints (`LAG()`, `DATE_TRUNC`, composite indexes) to clean TypeScript/React interfaces.

**Q: Have you worked with large or messy real-world datasets?**
Yes. I ingested and validated **76 NISAR satellite HDF5 granules (6.35 GB)** for NASA Space Apps 2026, and built a **99,441-order PostgreSQL e-commerce dataset** (Olist) with multi-table joins, CTEs, and data-quality anomaly checks to isolate a **6.77% late-delivery rate** across **96,470 delivered orders**.

**Q: Do you only do backend/data, or can you build the frontend too?**
Both. I build full-stack web apps in **React + TypeScript + Vite** (deployed on Vercel) as well as rapid analytical dashboards in **Streamlit**, so I can take a data product from raw ingestion all the way to the user's screen.

**Q: How do you ensure reliability and code quality?**
Automated testing and strict guardrails: **50 `pytest` tests** on Roshan Pit, GitHub Actions CI gating merges on test + type + lint + build checks, retry logic on external API syncs, and `/health/ready` health endpoints for deployment verification.

**Q: What certifications do you hold?**
- **Cisco Networking Academy:**
  - [Junior CyberSecurity Analyst](https://www.credly.com/badges/b7bd24a0-a428-4dac-9d4f-6bbd577d37bf) *(Issued Dec 2026)*
  - [Introduction to Cybersecurity](https://www.credly.com/badges/d3c5aff1-6706-4f51-9407-e8489579becb) *(Issued Aug 2026)*
  - [CCNA: Switching, Routing, and Wireless Essentials](https://www.credly.com/badges/5d187ea3-7a94-40d0-ac38-0558e02fd235) *(Issued Jan 2026)*
  - [CCNA: Introduction to Networks](https://www.credly.com/badges/62f95328-cf60-4dfb-b381-94a02509d6a7) *(Issued May 2025)*
- **DataCamp:** [Associate Data Engineer](https://www.datacamp.com/completed/statement-of-accomplishment/track/684fd7879027d9aa3e0bf97f8a5d36cd1afe5005) *(Issued Nov 2026 · Credential ID `684fd7879027d9aa3e0bf97f8a5d36cd1afe5005`)*
- **NASA:** [NASA Space Apps Challenge 2026](https://www.spaceappschallenge.org/2026/find-a-team/space-mangoes/?tab=project) *(Issued Nov 2026)*
- **Accenture:** [Skills To Succeed Academy](https://www.linkedin.com/in/josh-bernard-magsipoc-12b78a2b1/overlay/Certifications/761648430/treasury/?profileId=ACoAAEsLMDMBHJhJf5df9v4UOyKUH3gIwOtsIUM) *(Issued May 2025)*

---

## Draft Copy for Portfolio `Expertise / About` Bento Grid

*(Mapped directly to the 6-tile bento layout in `Home - Desktop - 01` so you can drop this into the site and tweak as needed.)*

- **Tile 1 (Identity / Origin):**
  - **Title:** `cebu, ph → production`
  - **Copy:** BSCS at University of San Carlos (`2024–2027`). Started in industrial data analytics at Knowles Corp; now engineering fault-tolerant data and full-stack web systems.
- **Tile 2 (Data Engineering & PostgreSQL):**
  - **Title:** `data engineering`
  - **Copy:** Idempotent PostgreSQL pipelines (`ON CONFLICT`, `COALESCE`, composite indexes), CTE & window-function analytics, and validation workflows across 99k+ orders and 6.35 GB of NASA satellite HDF5 data.
- **Tile 3 (Backend & API Systems):**
  - **Title:** `backend & apis`
  - **Copy:** FastAPI + Python services built for concurrency and safety—thread-safe pooling, per-account locking, 24h TTL caching, SQL allowlists, and `/health/ready` probes.
- **Tile 4 (Full-Stack Delivery):**
  - **Title:** `full-stack analytics`
  - **Copy:** End-to-end delivery from raw ingestion to React/TypeScript (Vite) and Streamlit interfaces, deployed cleanly on Vercel + Neon PostgreSQL.
- **Tile 5 (Reliability & CI/CD):**
  - **Title:** `testing & ci/cd`
  - **Copy:** Production habits by default: 50+ `pytest` suites, GitHub Actions pipelines (tests, type-checks, `oxlint`, builds), PR reviews, and Shortcut tracking.
- **Tile 6 (Full-Width — Certifications & Core Stack):**
  - **Header:** `core stack & credentials` · `verified foundations`
  - **Inner panel:** Python · SQL · TypeScript · PostgreSQL · FastAPI · React · Vite · Streamlit · GitHub Actions · Vercel · *DataCamp Associate Data Engineer (SQL)* · *Cisco CCNA & Cybersecurity*
