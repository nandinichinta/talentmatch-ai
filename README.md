# TalentMatch AI

**AI-powered resume screening and job matching** using React, Node.js, Express, Python, scikit-learn and optional MySQL.

TalentMatch helps recruiters compare resumes with a role description, inspect ranked relevance scores, and spot detected skill gaps. It supports pasted resume text and PDF, TXT, DOC and DOCX uploads.

> Match scores are explainable relevance signals for human review. This portfolio prototype does not predict job performance or make hiring decisions.

## Highlights

- React recruiter dashboard with job, candidate, insight and settings views.
- Resume upload and text extraction for PDF, TXT, Word `.doc` and `.docx` files.
- Python NLP baseline using TF-IDF vectors and cosine similarity.
- Skill detection, weighted match scores, candidate ranking and gap summaries.
- Candidate search, minimum-score filters, detail view and CSV export.
- Optional MySQL persistence for role descriptions and match summaries.
- Demo mode works without a database; sample candidates are included.

## Matching flow

```text
Role description + resumes
             ↓
PDF / Word / text extraction
             ↓
TF-IDF vectorization + cosine similarity
             ↓
Supported-skill coverage
             ↓
Weighted score → ranked shortlist + skill gaps
```

The score combines **65% text similarity** with **35% role-skill coverage**. The supported skill vocabulary is editable in `ml/matcher.py`; it is a transparent heuristic and has no validated accuracy claim. Text-based PDFs are supported; scanned image-only PDFs need OCR before matching.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, CSS |
| API | Node.js, Express, Multer |
| NLP | Python, scikit-learn (`TfidfVectorizer`, cosine similarity) |
| Document parsing | pypdf, word-extractor |
| Persistence | MySQL 8+ (optional) |

## Run locally

Prerequisites: Node.js 18+, Python 3.9+, and optionally MySQL 8+.

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
python3 -m venv .venv
source .venv/bin/activate             # Windows: .venv\\Scripts\\activate
pip install -r ml/requirements.txt
cp backend/.env.example backend/.env  # Optional: configure MySQL values
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The React dashboard runs on port 5173 and the Express API on port 4000. The API automatically uses `.venv` when it exists.

To enable MySQL persistence, create the schema with:

```bash
mysql -u root -p < database/schema.sql
```

Then set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` in `backend/.env`. Without `DB_HOST`, the app runs in demo mode and retains results for the current session only. Raw resume files and extracted resume text are not stored by the API; when MySQL is enabled it stores the role description, candidate names, scores and detected skill summaries.

## Use the dashboard

1. Edit the role title and job description.
2. Add resume text, or choose **Browse files** / drop PDF, TXT, DOC or DOCX files into the upload area. Up to 20 resumes, 5 MB each.
3. Select **Analyze candidates**.
4. Review ranked scores and skill gaps; search or filter the shortlist, open candidate details, or export the visible results as CSV.

## API

- `GET /api/health` — API status and database mode.
- `POST /api/match` — multipart form fields: `jobTitle` (optional), `jobDescription` (required, at least 20 characters), `candidates` (JSON array of `{ "name": "...", "text": "..." }`), and optional `resumes` files.

The response returns sorted candidates with a 0–100 score, matched skills, missing skills and a short coverage summary.

## Repository layout

```text
.
├── backend/       # Express API and optional MySQL persistence
├── database/      # MySQL schema
├── frontend/      # React recruiter dashboard
├── ml/            # Python matching and PDF text extraction
├── .gitignore
├── package.json
└── README.md
```

## GitHub repository description

> AI resume screening and job matching with React, Express, Python TF-IDF, cosine similarity, PDF/Word parsing and optional MySQL.
