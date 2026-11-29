import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import db from '../database.js';
import { FARSLY_PROMOS } from '../utils/promos.js';

const router = Router();

function formatDbMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: `$${Number(row.price).toFixed(2)}`,
    numericPrice: Number(row.price),
    calories: row.calories,
    protein: row.protein,
    rating: row.rating,
    reviewCount: row.review_count,
    badge: row.badge || null,
    ingredients: JSON.parse(row.ingredients || '[]'),
    image: row.image || null,
    available: Boolean(row.available),
  };
}

/**
 * Deterministic curated recommender used when GEMINI_API_KEY is unset
 * or when Gemini returns an error / invalid IDs.
 * Always selects strictly from currently available DB items.
 */
function curatedFallbackRecommend(pool, { message = '', flavor, activity, dietary = [], surpriseMe }) {
  if (pool.length === 0) {
    return {
      reply: 'Our kitchen is currently refreshing the menu. Check back shortly for fresh organic bowls!',
      picks: [],
    };
  }

  if (surpriseMe) {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(2, shuffled.length));
    return {
      reply: "Chef's intuition says today calls for a bold, nourishing surprise! Here are two fresh picks crafted just for you:",
      picks: chosen.map((item) => ({
        id: item.id,
        reason: `A standout ${item.category.toLowerCase()} favorite (${item.calories} kcal, ${item.protein} protein) picked fresh for your surprise meal.`,
      })),
    };
  }

  const msg = String(message || '').toLowerCase();
  const dietTerms = (Array.isArray(dietary) ? dietary : []).map((d) => String(d).toLowerCase());

  const scored = pool.map((item) => {
    let score = Number(item.rating || 4.5);
    const haystack = `${item.name} ${item.category} ${item.description} ${(item.ingredients || []).join(' ')}`.toLowerCase();

    if (flavor === 'spicy' && /(spicy|chili|jalapen|sriracha|ginger|ponzu)/.test(haystack)) score += 4;
    if (flavor === 'sweet' && /(sweet|teriyaki|mango|citrus|peach|honey|matcha|lemonade)/.test(haystack)) score += 4;
    if (flavor === 'savory' && /(salmon|chicken|teriyaki|tuna|sesame|tofu|quinoa|grain)/.test(haystack)) score += 4;
    if (flavor === 'fresh' && /(salad|greens|cucumber|avocado|edamame|kombucha|citrus)/.test(haystack)) score += 4;

    if (activity === 'post-workout') {
      const proteinNum = parseInt(String(item.protein || '0'), 10) || 0;
      if (proteinNum >= 30) score += 5;
      else if (proteinNum >= 18) score += 2;
    }
    if (activity === 'work-study' && /(salmon|avocado|greens|quinoa|matcha|bowl)/.test(haystack)) score += 3;
    if (activity === 'need-energy' && /(kombucha|matcha|citrus|salmon|grain|sweet potato)/.test(haystack)) score += 4;
    if (activity === 'chill' && /(tea|kombucha|salad|wrap|tofu)/.test(haystack)) score += 3;

    if (dietTerms.some((d) => d.includes('vegan')) && /(tofu|vegan|earth|kombucha|tea|greens)/.test(haystack) && !/(salmon|tuna|chicken|shrimp)/.test(haystack)) {
      score += 6;
    }
    if (dietTerms.some((d) => d.includes('high-protein'))) {
      const proteinNum = parseInt(String(item.protein || '0'), 10) || 0;
      if (proteinNum >= 25) score += 4;
    }

    if (msg) {
      const tokens = msg.split(/\s+/).filter((t) => t.length > 2);
      for (const t of tokens) {
        if (haystack.includes(t)) score += 2.5;
      }
    }

    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.min(2, scored.length));

  const flavorPhrase = flavor ? `${flavor} ` : '';
  const activityPhrase = activity ? ` for ${activity.replace('-', ' ')}` : '';
  return {
    reply: `I scanned today's fresh kitchen menu and picked ${top.length === 1 ? 'a dish' : 'two dishes'} with a ${flavorPhrase}profile${activityPhrase}:`,
    picks: top.map(({ item }) => ({
      id: item.id,
      reason: `Crafted with ${item.ingredients.slice(0, 3).join(', ') || 'organic ingredients'} — balanced at ${item.calories} kcal and ${item.protein} protein.`,
    })),
  };
}

/**
 * Call Gemini 2.5 Flash to choose 1-2 real menu IDs from the DB catalog.
 */
async function askGeminiFarrel(pool, params) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const catalog = pool.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    price: item.numericPrice,
    calories: item.calories,
    protein: item.protein,
    ingredients: item.ingredients,
    description: item.description,
  }));

  const recentHistory = Array.isArray(params.history)
    ? params.history.slice(-6).map((h) => `${h.role === 'assistant' ? 'Farrel' : 'Customer'}: ${String(h.text || '').slice(0, 220)}`).join('\n')
    : '';

  const prompt = `You are Farrel, Farsly's warm, concise, organic meal concierge.
Pick 1 or 2 dishes ONLY from the available catalog below. Never invent dishes, prices, or promo codes.

AVAILABLE CATALOG JSON:
${JSON.stringify(catalog)}

CUSTOMER REQUEST:
- Craving / message: "${String(params.message || '').slice(0, 400)}"
- Flavor preference: "${params.flavor || 'any'}"
- Activity / mood: "${params.activity || 'any'}"
- Dietary tags: ${JSON.stringify(params.dietary || [])}
- Max budget: ${params.budget ? `$${params.budget}` : 'none'}
- Surprise Me mode: ${Boolean(params.surpriseMe)}
${recentHistory ? `\nRECENT CHAT:\n${recentHistory}` : ''}

Return STRICT JSON matching this schema:
{
  "reply": "Warm 1-2 sentence conversational response from Farrel",
  "picks": [
    { "id": "exact-catalog-id", "reason": "Friendly 1-sentence reason tailored to customer mood/craving" }
  ]
}`;

  const ai = new GoogleGenAI({ apiKey });
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Gemini request timed out')), 8000),
  );

  const response = await Promise.race([
    ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: params.surpriseMe ? 0.9 : 0.65,
      },
    }),
    timeoutPromise,
  ]);

  const text = response?.text;
  if (!text) return null;

  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.picks)) return null;

  return parsed;
}

/* ──────────────────────────────────────────
   POST /api/ai/farrel  –  public customer assistant
   Single fast non-streaming endpoint hydrated strictly from DB
   ────────────────────────────────────────── */
router.post('/farrel', async (req, res) => {
  try {
    const {
      message = '',
      flavor = '',
      activity = '',
      dietary = [],
      budget,
      surpriseMe = false,
      history = [],
    } = req.body || {};

    // Query live available items from database
    const rows = db.prepare('SELECT * FROM menu_items WHERE available = 1 ORDER BY rating DESC, name ASC').all();
    const allAvailable = rows.map(formatDbMenuItem);

    let candidatePool = allAvailable;
    const numericBudget = budget !== undefined && budget !== null && budget !== '' ? Number(budget) : null;
    if (numericBudget !== null && !Number.isNaN(numericBudget) && numericBudget > 0) {
      const affordable = allAvailable.filter((item) => item.numericPrice <= numericBudget);
      if (affordable.length > 0) {
        candidatePool = affordable;
      }
    }

    const byId = new Map(allAvailable.map((item) => [item.id, item]));

    let aiResult = null;
    let source = 'curated';

    try {
      const geminiRaw = await askGeminiFarrel(candidatePool, {
        message,
        flavor,
        activity,
        dietary,
        budget: numericBudget,
        surpriseMe,
        history,
      });

      if (geminiRaw && Array.isArray(geminiRaw.picks)) {
        const validPicks = geminiRaw.picks
          .filter((p) => p && typeof p.id === 'string' && byId.has(p.id))
          .slice(0, 2);

        if (validPicks.length > 0) {
          aiResult = {
            reply: typeof geminiRaw.reply === 'string' && geminiRaw.reply.trim()
              ? geminiRaw.reply.trim()
              : "Here's what I picked fresh from the kitchen for you!",
            picks: validPicks,
          };
          source = 'gemini';
        }
      }
    } catch (geminiErr) {
      console.warn('[Farrel AI] Falling back to curated recommender:', geminiErr.message);
    }

    if (!aiResult) {
      aiResult = curatedFallbackRecommend(candidatePool, {
        message,
        flavor,
        activity,
        dietary,
        surpriseMe,
      });
    }

    // Hydrate strictly from DB rows (never trust AI prices, names, or images)
    const recommendations = aiResult.picks
      .map((pick) => {
        const dbItem = byId.get(pick.id);
        if (!dbItem) return null;
        return {
          id: dbItem.id,
          reason: String(pick.reason || dbItem.description).trim(),
          item: dbItem,
        };
      })
      .filter(Boolean);

    // Attach server-approved promo/voucher when recommendations exist
    let promo = null;
    if (recommendations.length > 0) {
      promo = surpriseMe ? FARSLY_PROMOS.SURPRISE15 : FARSLY_PROMOS.FARREL10;
    }

    res.json({
      reply: aiResult.reply,
      recommendations,
      promo,
      source,
    });
  } catch (err) {
    console.error('POST /api/ai/farrel error:', err);
    res.status(500).json({ error: 'Farrel is taking a short break. Please try again shortly.' });
  }
});

export default router;
