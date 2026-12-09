"""Explainable baseline matching with TF-IDF, cosine similarity and skill coverage."""
import json
import re
import sys

SKILLS = [
    'python', 'java', 'javascript', 'typescript', 'react', 'node.js', 'express', 'sql', 'mysql',
    'postgresql', 'mongodb', 'aws', 'azure', 'docker', 'kubernetes', 'git', 'html', 'css',
    'machine learning', 'scikit-learn', 'tensorflow', 'pytorch', 'nlp', 'data analysis',
    'pandas', 'numpy', 'fastapi', 'rest api', 'leadership', 'communication', 'agile', 'linux',
]

def clean(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()

def resume_text(candidate):
    if candidate.get('text'):
        return clean(candidate.get('text'))
    encoded = candidate.get('fileBase64')
    if not encoded:
        return ''
    import base64
    data = base64.b64decode(encoded)
    if str(candidate.get('name', '')).lower().endswith('.pdf'):
        try:
            from pypdf import PdfReader
            from io import BytesIO
            return clean(' '.join(page.extract_text() or '' for page in PdfReader(BytesIO(data)).pages))
        except ImportError as exc:
            raise RuntimeError('Install the PDF dependency with pip install -r ml/requirements.txt') from exc
    return clean(data.decode('utf-8', errors='ignore'))

def main():
    payload = json.load(sys.stdin)
    job = clean(payload.get('jobDescription'))
    candidates = payload.get('candidates', [])
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity
        texts = [resume_text(c) for c in candidates]
        corpus = [job] + texts
        matrix = TfidfVectorizer(stop_words='english', ngram_range=(1, 2), max_features=8000).fit_transform(corpus)
        similarity = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
    except ValueError:
        similarity = [0.0] * len(candidates)
    required = [s for s in SKILLS if re.search(r'(?<![\w+#.])' + re.escape(s) + r'(?![\w+#.])', job, re.I)]
    results = []
    for index, candidate in enumerate(candidates):
        text = texts[index]
        found = [s for s in required if re.search(r'(?<![\w+#.])' + re.escape(s) + r'(?![\w+#.])', text, re.I)]
        missing = [s for s in required if s not in found]
        skill_coverage = len(found) / len(required) if required else 0
        score = round((float(similarity[index]) * 0.65 + skill_coverage * 0.35) * 100)
        results.append({'name': candidate.get('name') or f'Candidate {index + 1}', 'score': score, 'matchedSkills': found, 'missingSkills': missing, 'summary': f'{len(found)} of {len(required)} detected role skills found' if required else 'No supported skills detected in the job description'})
    results.sort(key=lambda item: item['score'], reverse=True)
    print(json.dumps(results))

if __name__ == '__main__':
    main()
