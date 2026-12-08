#!/usr/bin/env node
/**
 * Ingestion du corpus RAG de démonstration (plan §10.2, `tools/rag/ingest`) — Node au lieu de Python (aucune
 * dépendance supplémentaire). Plein texte immédiat ; vecteurs (768) calculés seulement si GEMINI_API_KEY est fournie.
 *   DATABASE_URL=postgres://… node tools/rag/ingest.mjs [corpus.json]
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? join(here, 'corpus.demo.json');
const corpus = JSON.parse(readFileSync(file, 'utf8'));
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:54329/postgres', { max: 1 });

async function embed(text) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ content: { parts: [{ text }] }, outputDimensionality: 768 }),
  });
  if (!res.ok) throw new Error(`embedding ${res.status}`);
  return `[${(await res.json()).embedding.values.join(',')}]`;
}

let n = 0;
for (const d of corpus.documents) {
  const [doc] = await sql`
    insert into public.rag_documents (source, ref, grade, lang) values (${d.source}, ${d.ref}, ${d.grade}, ${d.lang})
    on conflict (source, ref, lang) do update set grade = excluded.grade returning id`;
  await sql`delete from public.rag_chunks where document_id = ${doc.id}`;
  const vec = await embed(d.text);
  await sql`insert into public.rag_chunks (document_id, source, ref, grade, lang, text, embedding)
            values (${doc.id}, ${d.source}, ${d.ref}, ${d.grade}, ${d.lang}, ${d.text}, ${vec}::vector)`;
  n++;
}
console.log(`${n} passage(s) ingéré(s)${process.env.GEMINI_API_KEY ? ' avec vecteurs' : ' (plein texte seul : pas de GEMINI_API_KEY)'}`);
await sql.end();
