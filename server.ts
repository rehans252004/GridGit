import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error('GEMINI_API_KEY is not configured in server environment secrets.');
    (err as Error & { status?: number }).status = 403;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('429') ||
    message.includes('503') ||
    message.includes('500') ||
    message.includes('UNAVAILABLE') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('ETIMEDOUT') ||
    message.includes('ECONNRESET')
  );
}

async function generateWithRetryAndFallback(
  contents: string,
  systemInstruction: string,
  responseSchema: Record<string, unknown>
): Promise<string> {
  const ai = getGeminiClient();
  let lastError: unknown = null;

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
        const text = response.text?.trim();
        if (!text) {
          throw new Error(`Empty response returned by ${model}`);
        }
        return text;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
          throw err;
        }
        if (attempt < 2 && isRetryableError(err)) {
          const backoffMs = 350 * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini API request failed.');
}

function sanitizeString(input: unknown, maxLen = 600): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

interface SheetRowPayload {
  id?: string;
  cells: Record<string, string>;
}

function validateSheetRows(rows: unknown): SheetRowPayload[] {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 60) {
    throw new Error('Invalid sheet rows payload: expected 1 to 60 rows.');
  }
  const allowedCols = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  return rows.map((row) => {
    if (!row || typeof row !== 'object' || !('cells' in row)) {
      throw new Error('Invalid row structure in sheet payload.');
    }
    const rawCells = (row as { cells: unknown }).cells;
    if (!rawCells || typeof rawCells !== 'object') {
      throw new Error('Invalid cells object in sheet payload.');
    }
    const cleanCells: Record<string, string> = {};
    for (const [col, val] of Object.entries(rawCells as Record<string, unknown>)) {
      if (allowedCols.has(col)) {
        cleanCells[col] = sanitizeString(String(val ?? ''), 160);
      }
    }
    return {
      id: typeof (row as { id?: unknown }).id === 'string' ? sanitizeString((row as { id: string }).id, 64) : undefined,
      cells: cleanCells,
    };
  });
}

function sendApiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const statusFromErr = (err as { status?: number })?.status;
  let status = statusFromErr && statusFromErr >= 400 ? statusFromErr : 500;
  if (message.includes('Invalid') || message.includes('required')) status = 400;
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('not configured')) {
    status = 403;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    status = 429;
  }
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'gridgit-api' });
  });

  // 1. Unified AI Command Bar
  app.post('/api/ai/command', async (req: Request, res: Response) => {
    try {
      const prompt = sanitizeString(req.body?.prompt, 500);
      const repoTitle = sanitizeString(req.body?.repoTitle, 120);
      const activeVersion = sanitizeString(req.body?.activeVersion, 40);
      const headers = Array.isArray(req.body?.headers)
        ? req.body.headers.slice(0, 7).map((h: unknown) => sanitizeString(h, 60))
        : [];
      const rows = validateSheetRows(req.body?.rows);
      const v1Rows = Array.isArray(req.body?.v1Rows) ? validateSheetRows(req.body.v1Rows) : [];

      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const systemInstruction = `You are GridGit AI, an enterprise financial modeling, spreadsheet formula, and visual analytics copilot.
Return valid JSON matching the schema.
Rules:
- Row numbers in Excel start at row 2 (since row 1 is headers), so rowIndex 0 corresponds to Excel row 2, rowIndex 1 to row 3, etc.
- Columns are strictly A, B, C, D, E, F, G.
- Use standard Excel formulas starting with '=' (e.g. =(D2-E2)/D2, =D2*0.18, =SUM(D2:D8)).
- If the user asks to add a calculated column (like "Add 18% GST column"), set updatedHeaders (all 7 headers A-G) using an available or secondary column (such as F or E) and emit cellEdits for every row with the corresponding Excel formula (e.g. =D2*0.18).
- If the user asks to sort rows (e.g. "Sort highest to lowest"), set sortBy with colKey (A-G) and direction ("asc" or "desc").
- If the user asks to remove duplicates, identify duplicate rowIndex entries in removeRowIndices (0-based index in the provided rows array).
- If the user asks to flag rows over budget or highlight anomalies (e.g. "Highlight rows above 50000"), set flag='red' or flag='amber' or flag='emerald' on cellEdits and update column G status text cleanly.
- If the user asks to compare versions (v1.0 vs v2.0), summarize concrete differences between v1Rows and current rows in summary and newInsights, with empty cellEdits if no mutations are requested.
- Keep insights crisp, quantitative, and executive-ready.`;

      const userContent = JSON.stringify({
        repoTitle,
        activeVersion,
        headers,
        currentRows: rows,
        v1BaselineRows: v1Rows.slice(0, 25),
        userPrompt: prompt,
      });

      const schema = {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: 'Concise 1-2 sentence summary of actions or comparison findings.' },
          commitMessage: { type: Type.STRING, description: 'Git-style short commit message (under 72 chars).' },
          updatedHeaders: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Optional replacement 7 headers (A-G) if adding or renaming a column.',
          },
          sortBy: {
            type: Type.OBJECT,
            properties: {
              colKey: { type: Type.STRING },
              direction: { type: Type.STRING },
            },
          },
          cellEdits: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rowIndex: { type: Type.INTEGER },
                colKey: { type: Type.STRING },
                value: { type: Type.STRING },
                flag: { type: Type.STRING },
              },
              required: ['rowIndex', 'colKey', 'value'],
            },
          },
          removeRowIndices: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          newInsights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['summary', 'commitMessage', 'cellEdits', 'removeRowIndices', 'newInsights'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 2. Plain-English Formula Explainer
  app.post('/api/ai/explain-formula', async (req: Request, res: Response) => {
    try {
      const cellCoord = sanitizeString(req.body?.cellCoord, 10);
      const formula = sanitizeString(req.body?.formula, 200);
      const computedValue = sanitizeString(String(req.body?.computedValue ?? ''), 80);
      const headers = Array.isArray(req.body?.headers)
        ? req.body.headers.slice(0, 7).map((h: unknown) => sanitizeString(h, 60))
        : [];

      if (!cellCoord || !formula) {
        res.status(400).json({ error: 'Cell coordinate and formula are required.' });
        return;
      }

      const systemInstruction = `You explain spreadsheet formulas to analysts, consultants, teams, and students in crystal-clear plain English, plus show a readable formula logic breakdown.`;
      const userContent = JSON.stringify({ cellCoord, formula, computedValue, columnHeaders: headers });

      const schema = {
        type: Type.OBJECT,
        properties: {
          plainEnglish: { type: Type.STRING },
          stepByStep: { type: Type.ARRAY, items: { type: Type.STRING } },
          formulaLogic: { type: Type.STRING },
          tweakSuggestion: { type: Type.STRING },
        },
        required: ['plainEnglish', 'stepByStep', 'formulaLogic', 'tweakSuggestion'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 3. Inline Tweak Formula with AI
  app.post('/api/ai/tweak-formula', async (req: Request, res: Response) => {
    try {
      const cellCoord = sanitizeString(req.body?.cellCoord, 10);
      const currentFormula = sanitizeString(req.body?.currentFormula, 200);
      const instruction = sanitizeString(req.body?.instruction, 300);
      const headers = Array.isArray(req.body?.headers)
        ? req.body.headers.slice(0, 7).map((h: unknown) => sanitizeString(h, 60))
        : [];

      if (!cellCoord || !instruction) {
        res.status(400).json({ error: 'Cell coordinate and instruction are required.' });
        return;
      }

      const systemInstruction = `Convert the user's plain-English tweak instruction into a valid Excel formula for cell ${cellCoord} referencing columns A-G. Always begin formulas with '='.`;
      const userContent = JSON.stringify({ cellCoord, currentFormula, instruction, columnHeaders: headers });

      const schema = {
        type: Type.OBJECT,
        properties: {
          newFormula: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: ['newFormula', 'explanation'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 4. Executive Summary Refresh
  app.post('/api/ai/executive-summary', async (req: Request, res: Response) => {
    try {
      const repoTitle = sanitizeString(req.body?.repoTitle, 120);
      const kpis = req.body?.kpis && typeof req.body.kpis === 'object' ? req.body.kpis : {};
      const rows = validateSheetRows(req.body?.rows);

      const systemInstruction = `Generate 3 concise, high-signal executive bullets covering top performance drivers, budget/margin risks, and recommended next actions based strictly on the provided numbers.`;
      const userContent = JSON.stringify({ repoTitle, kpis, rows: rows.slice(0, 15) });

      const schema = {
        type: Type.OBJECT,
        properties: {
          bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['bullets'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 5. Resolve PR Comment with AI
  app.post('/api/ai/resolve-comment', async (req: Request, res: Response) => {
    try {
      const commentText = sanitizeString(req.body?.commentText, 400);
      const targetRef = sanitizeString(req.body?.targetRef, 40);
      const headers = Array.isArray(req.body?.headers)
        ? req.body.headers.slice(0, 7).map((h: unknown) => sanitizeString(h, 60))
        : [];
      const rows = validateSheetRows(req.body?.rows);

      if (!commentText || !targetRef) {
        res.status(400).json({ error: 'Comment text and target reference are required.' });
        return;
      }

      const systemInstruction = `You resolve spreadsheet/dashboard PR review comments by proposing targeted cell edits (0-based rowIndex, colKey A-G, value) and a concise Git commit message.`;
      const userContent = JSON.stringify({ commentText, targetRef, headers, rows: rows.slice(0, 15) });

      const schema = {
        type: Type.OBJECT,
        properties: {
          resolutionSummary: { type: Type.STRING },
          commitMessage: { type: Type.STRING },
          cellEdits: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rowIndex: { type: Type.INTEGER },
                colKey: { type: Type.STRING },
                value: { type: Type.STRING },
                flag: { type: Type.STRING },
              },
              required: ['rowIndex', 'colKey', 'value'],
            },
          },
        },
        required: ['resolutionSummary', 'commitMessage', 'cellEdits'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 6. Generate Brand-New Workspace (Sheet + Visual Gallery)
  app.post('/api/ai/generate-workspace', async (req: Request, res: Response) => {
    try {
      const prompt = sanitizeString(req.body?.prompt, 500);
      const privacy = req.body?.privacy === 'public' ? 'public' : 'private';

      if (!prompt) {
        res.status(400).json({ error: 'Workspace prompt is required.' });
        return;
      }

      const systemInstruction = `Generate a complete 7-column (A-G) financial/analytics workbook and visual summary insights from the user prompt.
Column layout MUST strictly match:
- A: Line Item / Segment name (string)
- B: Region or Category (string, e.g. North America, EMEA, APAC)
- C: Owner (choose from Elena Vance, Marcus Chen, Priya Nair, Prof. David Miller)
- D: Revenue / Budget / Target (plain numeric string, e.g. "240000")
- E: Cost / Actual Spend (plain numeric string, e.g. "165000")
- F: Margin % or Variance % (Excel formula using row numbers starting at row 2, e.g. "=(D2-E2)/D2")
- G: Status (e.g. "On Track", "Over Budget", "Approved", "Needs Review")
Generate 6 to 8 realistic rows.`;

      const userContent = JSON.stringify({ prompt, privacy });

      const schema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          slug: { type: Type.STRING },
          description: { type: Type.STRING },
          headers: { type: Type.ARRAY, items: { type: Type.STRING } },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                A: { type: Type.STRING },
                B: { type: Type.STRING },
                C: { type: Type.STRING },
                D: { type: Type.STRING },
                E: { type: Type.STRING },
                F: { type: Type.STRING },
                G: { type: Type.STRING },
              },
              required: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
            },
          },
          insights: { type: Type.ARRAY, items: { type: Type.STRING } },
          initialReviewComment: { type: Type.STRING },
        },
        required: ['title', 'slug', 'description', 'headers', 'rows', 'insights', 'initialReviewComment'],
      };

      const raw = await generateWithRetryAndFallback(userContent, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // 7. Unstructured Paragraph Extraction Fallback
  app.post('/api/ai/parse-unstructured', async (req: Request, res: Response) => {
    try {
      const rawText = sanitizeString(req.body?.rawText, 3000);
      if (!rawText || rawText.length < 8) {
        res.status(400).json({ error: 'Unstructured text input is required.' });
        return;
      }

      const systemInstruction = `Extract structured tabular data from unstructured text/paragraphs into a clean 7-column (A-G) dataset for instant charting.
Rules:
- Extract every category/item and its associated numeric value(s). Expand k/M/B suffixes into plain integers (e.g., 45k -> "45000").
- Column layout:
  - A: Category / Label (string)
  - B: Segment or Group (string, e.g. Core, Region, or Category)
  - C: Owner or Source (string, e.g. "Extracted")
  - D: Primary Value (plain numeric string, e.g. "45000")
  - E: Comparison / Secondary Value (plain numeric string; if none mentioned, estimate or use dataset average)
  - F: Difference / Share % formula starting with '=' referencing row 2+ (e.g. "=(D2-E2)/D2")
  - G: Status ("On Track", "Above Avg", "Below Plan", or "Needs Review")
- Provide descriptive 7 headers matching the text.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          headers: { type: Type.ARRAY, items: { type: Type.STRING } },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                A: { type: Type.STRING },
                B: { type: Type.STRING },
                C: { type: Type.STRING },
                D: { type: Type.STRING },
                E: { type: Type.STRING },
                F: { type: Type.STRING },
                G: { type: Type.STRING },
              },
              required: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
            },
          },
          summaryText: { type: Type.STRING },
        },
        required: ['headers', 'rows', 'summaryText'],
      };

      const raw = await generateWithRetryAndFallback(rawText, systemInstruction, schema);
      res.json(JSON.parse(raw));
    } catch (err) {
      sendApiError(res, err);
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: null,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GridGit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GridGit server:', err);
  process.exit(1);
});
