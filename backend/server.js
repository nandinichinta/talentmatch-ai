import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import mysql from 'mysql2/promise';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';
import WordExtractor from 'word-extractor';

const app = express();
const port = Number(process.env.PORT || 4000);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const venvPython = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const python = process.env.PYTHON || (existsSync(venvPython) ? venvPython : 'python3');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 20 } });
app.use(cors({ origin: [process.env.CLIENT_ORIGIN || 'http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '1mb' }));

let pool;
if (process.env.DB_HOST) {
  pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME || 'talentmatch', waitForConnections: true, connectionLimit: 5 });
}

function match(jobDescription, candidates) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, [path.join(root, 'ml', 'matcher.py')], { cwd: root });
    let stdout = ''; let stderr = '';
    child.stdout.on('data', d => stdout += d); child.stderr.on('data', d => stderr += d);
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) return reject(new Error(stderr || 'Matching process failed'));
      try { resolve(JSON.parse(stdout)); } catch { reject(new Error('Could not read matching results')); }
    });
    child.stdin.end(JSON.stringify({ jobDescription, candidates }));
  });
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: pool ? 'configured' : 'demo mode' }));
app.post('/api/match', upload.array('resumes', 20), async (req, res) => {
  try {
    const jobDescription = String(req.body.jobDescription || '').trim();
    if (jobDescription.length < 20) return res.status(400).json({ error: 'Add a job description with at least 20 characters.' });
    const pasted = JSON.parse(req.body.candidates || '[]');
    const files = await Promise.all((req.files || []).map(async f => {
      const ext = path.extname(f.originalname).toLowerCase();
      const text = ['.doc', '.docx'].includes(ext) ? (await new WordExtractor().extract(f.buffer)).getBody() : undefined;
      return { name: f.originalname, fileBase64: text ? undefined : f.buffer.toString('base64'), text, mimeType: f.mimetype };
    }));
    const candidates = [...pasted, ...files].filter(c => c.text?.trim() || c.fileBase64).slice(0, 20);
    if (!candidates.length) return res.status(400).json({ error: 'Add at least one resume as text or upload a PDF, TXT, DOC or DOCX file.' });
    if ((req.files || []).some(f => !['.txt', '.pdf', '.doc', '.docx'].includes(path.extname(f.originalname).toLowerCase()))) return res.status(400).json({ error: 'Upload resumes as .txt, .pdf, .doc or .docx files.' });
    const results = await match(jobDescription, candidates);
    if (pool) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [job] = await conn.execute('INSERT INTO jobs (title, description) VALUES (?, ?)', [req.body.jobTitle || 'Untitled role', jobDescription]);
        for (const candidate of results) await conn.execute('INSERT INTO candidates (job_id, name, match_score, matched_skills, missing_skills) VALUES (?, ?, ?, ?, ?)', [job.insertId, candidate.name, candidate.score, JSON.stringify(candidate.matchedSkills), JSON.stringify(candidate.missingSkills)]);
        await conn.commit();
      } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    }
    res.json({ results, saved: Boolean(pool) });
  } catch (error) { res.status(500).json({ error: error.message || 'Unable to analyze resumes.' }); }
});
app.listen(port, () => console.log(`TalentMatch API ready at http://localhost:${port}`));
