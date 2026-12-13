import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { requireModule } from "../_shared/access.ts"
import { withCors } from "../_shared/cors.ts"
import { internalError } from "../_shared/http.ts"

// Global fourni par le runtime Supabase. edge-runtime.d.ts est importé plus haut mais
// ses déclarations globales ne sont pas vues par deno check : déclaration locale, typage seul.
declare const EdgeRuntime: { waitUntil<T>(promise: Promise<T>): Promise<T> }
import { anthropicSimple } from "../_shared/anthropic.ts"
import { extractJson } from "../_shared/extract-json.ts"
import { buildPlanSystemPrompt, buildRetryPrompt } from "../_shared/training/methodology.ts"
import { validatePlan } from "../_shared/training/validate.ts"
import { persistPlan } from "../_shared/training/persist.ts"
import { expandPlan } from "../_shared/training/expand.ts"
import { computeWeekBounds, dayTs, todayISO, type WeekBounds } from "../_shared/training/weeks.ts"
import {
  consigneModifications, lireModifications, plageRegeneration, toucheAllures, type Modifications, type PlanActuel,
} from "../_shared/training/modification.ts"
import { aUneConnexion } from "../_shared/sources/connexions.ts"
import type { GeneratedPlan } from "../_shared/training/types.ts"
import { buildRegenChunkPrompt, formatHistory } from "./prompt.ts"

const MODEL = "claude-sonnet-4-6"
const CHUNK_WEEKS = 4
const MAX_TOKENS = 8000
const TASK_TIMEOUT_MS = 120_000

const json = (status: number, body: unknown) => Response.json(body, { status })

// Échecs écrits dans generation_error et affichés tels quels sur le dashboard : texte
// pour l'utilisateur, le détail technique part dans les journaux (règle des erreurs).
const ECHEC_REGLES = "Les semaines proposées ne respectaient pas les règles, même après une deuxième tentative."
const ECHEC_DELAI = "La régénération a pris trop de temps."
const ECHEC_AUTRE = "La régénération n'a pas abouti."
const MESSAGE_DELAI = "Régénération trop longue"
// Consigne d'une reprise : les changements d'origine ne sont plus connus, les
// données du plan sont déjà à jour.
const CONSIGNE_REPRISE = consigneModifications({}, {} as PlanActuel)

async function timed<T>(planId: string, phase: string, fn: () => Promise<T>): Promise<T> {
  const t0 = Date.now()
  try {
    return await fn()
  } finally {
    console.log(`[regenerate-plan] ${planId} · ${phase} : ${Date.now() - t0} ms`)
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const guard = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms) })
  return Promise.race([p, guard]).finally(() => clearTimeout(timer))
}

async function generateAndParse(system: string, messages: Array<{ role: "user" | "assistant"; content: string }>) {
  const text = await anthropicSimple({ model: MODEL, max_tokens: MAX_TOKENS, system, messages })
  try {
    return JSON.parse(extractJson(text)) as GeneratedPlan
  } catch (err) {
    throw new Error(`JSON invalide : ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** Historique des semaines passées (< currentWeek) formaté pour le prompt. */
async function buildHistoryText(admin: SupabaseClient, planId: string, currentWeek: number): Promise<string> {
  const { data: weeks } = await admin
    .from("training_weeks")
    .select("week_number, block, start_date")
    .eq("plan_id", planId)
    .lt("week_number", currentWeek)
    .order("week_number", { ascending: true })
  const pastWeeks = (weeks ?? []) as Array<{ week_number: number; block: string | null; start_date: string | null }>
  if (!pastWeeks.length) return "  (aucune semaine écoulée)"

  const { data: pastSessions } = await admin
    .from("training_sessions")
    .select("zone, type, title, status, analysis, training_weeks!inner(week_number)")
    .eq("plan_id", planId)
    .lt("training_weeks.week_number", currentWeek)
    .order("scheduled_date", { ascending: true })

  const byWeek = new Map<number, Array<{ zone: string; type: string; title: string; status: string; verdict: string | null }>>()
  for (const s of (pastSessions ?? []) as Array<Record<string, unknown>>) {
    const wn = (s.training_weeks as { week_number: number }).week_number
    const analysis = s.analysis as { verdict?: string } | null
    const arr = byWeek.get(wn) ?? []
    arr.push({ zone: s.zone as string, type: s.type as string, title: s.title as string, status: s.status as string, verdict: analysis?.verdict ?? null })
    byWeek.set(wn, arr)
  }
  return formatHistory(pastWeeks, byWeek)
}

/** Résumé compact des semaines déjà régénérées ce run (continuité inter-chunks). */
async function buildRegeneratedText(admin: SupabaseClient, planId: string, from: number, to: number): Promise<string> {
  if (to <= from) return ""
  const { data } = await admin
    .from("training_weeks")
    .select("week_number, block, target_km, focus, training_sessions(zone, type)")
    .eq("plan_id", planId)
    .gte("week_number", from)
    .lt("week_number", to)
    .order("week_number", { ascending: true })
  return ((data ?? []) as Array<Record<string, unknown>>)
    .map((w) => {
      const sess = ((w.training_sessions ?? []) as Array<Record<string, unknown>>).map((s) => `${s.zone}/${s.type}`).join(", ")
      return `  S${w.week_number} [${w.block ?? "?"}] ${w.target_km ?? "?"} km — ${w.focus ?? ""} · ${sess}`
    })
    .join("\n")
}

async function selfInvokeContinue(payload: Record<string, unknown>): Promise<void> {
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/regenerate-plan`
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
    body: JSON.stringify(payload),
  })
}

/**
 * Génère/persiste UN chunk des semaines régénérées [currentWeek..lastWeek], puis
 * chaîne le suivant. L'avancement = nb de semaines déjà (re)persistées ≥ currentWeek.
 */
async function runRegenChunk(
  admin: SupabaseClient,
  planId: string,
  userId: string,
  currentWeek: number,
  lastWeek: number,
  consigne: string,
): Promise<void> {
  // regen_from_week reste posé : « Réessayer » reprend au premier bloc manquant.
  const setError = (message: string) =>
    admin.from("training_plans").update({ generation_status: "error", generation_error: message }).eq("id", planId)
  const setReady = () =>
    admin.from("training_plans").update({ generation_status: "ready", generation_error: null, regen_from_week: null }).eq("id", planId)

  const t0 = Date.now()
  try {
    await withTimeout((async () => {
      const { data: plan } = await admin
        .from("training_plans")
        .select("start_date, race_name, race_date, race_distance_m, race_elevation_m, goal_time_sec, fitness_snapshot, notes")
        .eq("id", planId)
        .single()
      if (!plan) { console.error(`[regenerate-plan] ${planId} plan introuvable en cours de régénération`); return }

      const todayStr = todayISO()
      const raceDateStr = plan.race_date as string
      // Bornes calendaires du plan entier (mêmes que la génération) → cohérence
      // des semaines lundi→dimanche même après régénération partielle.
      const bounds = computeWeekBounds((plan.start_date as string | null) ?? todayStr, raceDateStr)
      const boundsByWeek = new Map<number, WeekBounds>(bounds.map((b) => [b.week_number, b]))

      const { count } = await admin
        .from("training_weeks")
        .select("*", { count: "exact", head: true })
        .eq("plan_id", planId)
        .gte("week_number", currentWeek)
      const done = count ?? 0

      const chunkStart = currentWeek + done
      const chunkEnd = Math.min(chunkStart + CHUNK_WEEKS - 1, lastWeek)
      if (chunkStart > lastWeek) {
        await setReady()
        return
      }

      const chunkBounds = bounds.filter((b) => b.week_number >= chunkStart && b.week_number <= chunkEnd)
      const chunkStartDate = chunkBounds[0]?.start ?? todayStr
      const lowerBoundStr = dayTs(chunkStartDate) < dayTs(todayStr) ? chunkStartDate : todayStr

      const historyText = await buildHistoryText(admin, planId, currentWeek)
      const regeneratedText = await buildRegeneratedText(admin, planId, currentWeek, chunkStart)

      const system = buildPlanSystemPrompt()
      const userPrompt = buildRegenChunkPrompt(
        plan as never, currentWeek, lastWeek, chunkStart, chunkEnd, chunkBounds, historyText, regeneratedText, todayStr, consigne,
      )

      const finalizeWeeks = (p: GeneratedPlan) => {
        p.weeks = (p.weeks ?? []).filter((w) => w.week_number >= chunkStart && w.week_number <= chunkEnd)
        for (const w of p.weeks) {
          const b = boundsByWeek.get(w.week_number)
          if (b) w.start_date = b.start
        }
      }

      let regen = await timed(planId, `sonnet chunk ${chunkStart}-${chunkEnd} + parse`, () =>
        generateAndParse(system, [{ role: "user", content: userPrompt }]))
      finalizeWeeks(regen)

      let errors = validatePlan(regen, lowerBoundStr, raceDateStr, chunkStart, boundsByWeek)
      if (errors.length) {
        console.warn(`[regenerate-plan] ${planId} chunk ${chunkStart}-${chunkEnd} invalide (essai 1) :`, errors.slice(0, 8))
        regen = await timed(planId, `sonnet chunk ${chunkStart}-${chunkEnd} retry`, () =>
          generateAndParse(system, [
            { role: "user", content: userPrompt },
            { role: "assistant", content: JSON.stringify(regen) },
            { role: "user", content: buildRetryPrompt(errors) },
          ]))
        finalizeWeeks(regen)
        errors = validatePlan(regen, lowerBoundStr, raceDateStr, chunkStart, boundsByWeek)
      }
      if (errors.length) {
        console.error(`[regenerate-plan] ${planId} chunk ${chunkStart}-${chunkEnd} invalide après retry :`, errors.slice(0, 8))
        await setError(ECHEC_REGLES)
        return
      }

      await timed(planId, `persist chunk ${chunkStart}-${chunkEnd}`, () =>
        persistPlan(admin, planId, userId, expandPlan(regen)))

      if (chunkEnd >= lastWeek) {
        await setReady()
        console.log(`[regenerate-plan] ${planId} régénéré (semaines ${currentWeek} à ${lastWeek}) — dernier chunk ${chunkStart}-${chunkEnd}`)
      } else {
        console.log(`[regenerate-plan] ${planId} chunk ${chunkStart}-${chunkEnd}/${lastWeek} ok en ${Date.now() - t0} ms → chaînage`)
        await selfInvokeContinue({ continue_regen: { plan_id: planId, current: currentWeek, last: lastWeek, consigne } })
      }
    })(), TASK_TIMEOUT_MS, MESSAGE_DELAI)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[regenerate-plan] ${planId} erreur (${Date.now() - t0} ms) :`, message)
    await setError(message === MESSAGE_DELAI ? ECHEC_DELAI : ECHEC_AUTRE)
  }
}

async function handleRequest(req: Request): Promise<Response> {
  const authHeader = req.headers.get("Authorization")
  if (!authHeader) return json(401, { error: "Missing authorization" })

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch (err) {
    console.error("[regenerate-plan] corps invalide:", String(err))
    return json(400, { error: "Corps invalide" })
  }

  // ── Auto-invocation interne : chunk suivant ─────────────────────────────────
  if (body?.continue_regen) {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    if (authHeader !== `Bearer ${serviceKey}`) return json(401, { error: "Unauthorized (continuation)" })
    const c = body.continue_regen as { plan_id: string; current: number; last: number; consigne?: string }
    const { data: row } = await supabaseAdmin
      .from("training_plans")
      .select("user_id, generation_status")
      .eq("id", c.plan_id)
      .single()
    if (!row) return json(404, { error: "Plan introuvable" })
    if (row.generation_status !== "generating") return json(200, { ok: true, skipped: true })
    EdgeRuntime.waitUntil(runRegenChunk(supabaseAdmin, c.plan_id, row.user_id as string, c.current, c.last, c.consigne ?? CONSIGNE_REPRISE))
    return json(200, { ok: true })
  }

  // ── Requête utilisateur ─────────────────────────────────────────────────────
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  )
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return json(401, { error: "Unauthorized" })
  const denied = await requireModule(supabaseAdmin, user.id, "training")
  if (denied) return denied

  const planId = body.plan_id as string
  if (!planId) return json(400, { error: "plan_id requis" })

  const { data: plan, error: planErr } = await supabaseAdmin
    .from("training_plans")
    .select("id, status, generation_status, regen_from_week, start_date, race_name, race_date, race_distance_m, race_elevation_m, goal_time_sec, fitness_snapshot, notes")
    .eq("id", planId)
    .eq("user_id", user.id)
    .single()
  if (planErr || !plan) return json(404, { error: "Plan introuvable" })
  if (plan.status !== "active") return json(409, { error: "Ce plan n'est plus en cours." })
  // Reprise acceptée aussi en `generating` : le front la propose après 6 min sans fin
  // (chaîne coupée) ; elle repart des semaines déjà écrites.
  if (plan.generation_status === "generating" && body.reprendre !== true) {
    return json(409, { error: "Une génération est déjà en cours." })
  }

  const todayStr = todayISO()
  if (dayTs(plan.race_date) < dayTs(todayStr)) return json(400, { error: "La course est déjà passée." })

  // ── Réessayer après une régénération échouée : reprise au premier bloc manquant ──
  if (body.reprendre === true) {
    if (plan.generation_status === "ready" || plan.regen_from_week == null) {
      return json(409, { error: "Aucune régénération à reprendre." })
    }
    const from = plan.regen_from_week as number
    const last = computeWeekBounds((plan.start_date as string | null) ?? todayStr, plan.race_date).length
    const { error } = await supabaseAdmin
      .from("training_plans")
      .update({ generation_status: "generating", generation_error: null })
      .eq("id", planId)
    if (error) {
      console.error("[regenerate-plan] reprise statut:", error.message)
      return json(500, { error: "La régénération n'a pas pu reprendre." })
    }
    EdgeRuntime.waitUntil(runRegenChunk(supabaseAdmin, planId, user.id, from, last, CONSIGNE_REPRISE))
    return json(200, { plan_id: planId, regeneration: true })
  }

  // ── Modifier le plan (lot T4) : écrire les changements, régénérer s'il le faut ──
  if (plan.generation_status !== "ready") return json(409, { error: "Le plan n'est pas prêt." })
  const actuel = plan as unknown as PlanActuel
  const lu = lireModifications(body.modifications, actuel, todayStr)
  if ("erreur" in lu) return json(400, { error: lu.erreur })
  const mods: Modifications = lu.modifications

  if (mods.source) {
    if (!(await aUneConnexion(supabaseAdmin, user.id, mods.source))) {
      return json(400, { error: "Cette source n'est pas connectée." })
    }
  }

  const raceDate = mods.race_date ?? plan.race_date
  const start = (plan.start_date as string | null) ?? todayStr
  const { from, last } = plageRegeneration(start, raceDate, todayStr)
  const regenerer = toucheAllures(mods) && from <= last

  const { error: updErr } = await supabaseAdmin
    .from("training_plans")
    .update(regenerer
      ? { ...mods, generation_status: "generating", generation_error: null, regen_from_week: from }
      : mods)
    .eq("id", planId)
  if (updErr) {
    console.error("[regenerate-plan] écriture des changements:", updErr.message)
    return json(500, { error: "Tes changements n'ont pas pu être enregistrés." })
  }
  if (!regenerer) return json(200, { plan_id: planId, regeneration: false })

  // Semaines à partir de `from` supprimées (séances et étapes en cascade), celles
  // d'avant, semaine en cours comprise, restent telles quelles.
  const { error: delErr } = await supabaseAdmin
    .from("training_weeks")
    .delete()
    .eq("plan_id", planId)
    .gte("week_number", from)
  if (delErr) {
    console.error("[regenerate-plan] suppression semaines:", delErr.message)
    await supabaseAdmin.from("training_plans").update({ generation_status: "error", generation_error: ECHEC_AUTRE }).eq("id", planId)
    return json(500, { error: "La régénération n'a pas pu démarrer." })
  }

  EdgeRuntime.waitUntil(runRegenChunk(supabaseAdmin, planId, user.id, from, last, consigneModifications(mods, actuel)))
  return json(200, { plan_id: planId, regeneration: true })
}

Deno.serve(withCors(async (req) => {
  try {
    return await handleRequest(req)
  } catch (err) {
    return internalError("regenerate-plan", err)
  }
}))
