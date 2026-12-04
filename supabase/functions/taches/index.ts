import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { requireModule } from "../_shared/access.ts"
import { anthropicSimple } from "../_shared/anthropic.ts"
import { withCors } from "../_shared/cors.ts"
import { errorMessage, internalError } from "../_shared/http.ts"
import {
  type Commande, commandeDeSecours, type Etape, lireCommande, lireExplication, MAX_TACHES_LISTEES, MODELE_ESTIMATION,
  MODELE_EXPLICATION, messageCommande, messageExplication, poseDe, SYSTEME_COMMANDE, SYSTEME_EXPLICATION, type TacheDite,
  verifierCommande,
} from "../_shared/taches/ia.ts"
import {
  type Capacite, type Epinglee, type Options, planifier, type Priorite, PRIORITES, type Tache, tachesEnRetard,
} from "../_shared/taches/planifier.ts"
import { echeancesArrivees, estDate, type Unite } from "../_shared/taches/recurrences.ts"
import { positionEntre } from "../_shared/taches/ordre.ts"
import { phraseAjouts, phraseCibles, phraseListe } from "../_shared/taches/phrases.ts"
import {
  estHeure, estHeureDuRappel, instantParis, momentParis, texteRappel,
} from "../_shared/taches/rappels.ts"
import { type Abonnement, type CleVapid, envoyer } from "../_shared/taches/webpush.ts"
import { todayISO } from "../_shared/training/weeks.ts"

const TAG = "taches"

const json = (status: number, body: unknown) => Response.json(body, { status })

const NOT_FOUND = { error: "Tâche introuvable" }
const BAD_INPUT = { error: "Saisie invalide", code: "saisie_invalide" }
const SANS_NOTIFICATIONS = {
  error: "Les rappels ne sont pas encore configurés.",
  code: "notifications_non_configurees",
}
const NO_EXPLANATION = {
  error: "L'explication n'a pas pu être préparée. Réessaie.",
  code: "explication_indisponible",
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UNITES: readonly Unite[] = ["day", "week", "month"]

// Colonnes lues par le planificateur, et colonnes renvoyées au front.
const COLONNES_PLAN = "id, points, priority, deadline, scheduled_date, status, done_on, postpone_count, created_at, fixed"
const COLONNES = "*"

const ANALYSE_TIMEOUT_MS = 15_000
// Un rappel manqué de plus de 30 minutes (cron en retard) n'est plus envoyé.
const RETARD_MAX_RAPPEL_MS = 30 * 60_000
const EXPLICATION_TIMEOUT_MS = 60_000

interface Ctx {
  admin: SupabaseClient
  userId: string
}

type Body = Record<string, unknown>

// ── Entrée ───────────────────────────────────────────────────────────────────
// Trois chemins :
// - cron (service role) : actions `nuit` et `notifier` seulement ;
// - Raccourci Siri (en-tête x-taches-token, sans session) : actions `ajouter` et `consignes` ;
// - app (session Supabase) : toutes les actions de l'utilisateur.

async function handleRequest(req: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  const admin = createClient(supabaseUrl, serviceRoleKey)
  const authHeader = req.headers.get("Authorization")
  const jeton = req.headers.get("x-taches-token")

  if (await appelSysteme(authHeader, supabaseUrl, serviceRoleKey)) {
    const body = await lireBody(req)
    if (!body) return json(400, { error: "Corps JSON invalide" })
    if (body.action === "nuit") return json(200, await nuit(admin))
    if (body.action === "notifier") return json(200, await notifier(admin))
    return json(400, { error: "Action inconnue" })
  }

  let userId: string
  if (authHeader) {
    const supabase = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return json(401, { error: "Unauthorized" })
    userId = user.id
  } else if (jeton) {
    const found = await userDuJeton(admin, jeton)
    if (!found) return json(401, { error: "Jeton invalide" })
    userId = found
  } else {
    return json(401, { error: "Missing authorization" })
  }

  const denied = await requireModule(admin, userId, "taches")
  if (denied) return denied

  const body = await lireBody(req)
  if (!body) return json(400, { error: "Corps JSON invalide" })

  const ctx: Ctx = { admin, userId }
  if (!authHeader) {
    // Raccourci Siri : une phrase (ou une commande déjà lue), et les consignes pour la lire.
    if (body.action === "ajouter") return await ajouter(ctx, body)
    if (body.action === "consignes") return await consignes(ctx, body)
    return json(400, { error: "Action inconnue" })
  }

  switch (body.action) {
    case "ajouter":
      return await ajouter(ctx, body)
    case "consignes":
      return await consignes(ctx, body)
    case "modifier":
      return await modifier(ctx, body)
    case "deplacer":
      return await deplacer(ctx, body)
    case "terminer":
      return await terminer(ctx, body)
    case "rouvrir":
      return await rouvrir(ctx, body)
    case "supprimer":
      return await supprimer(ctx, body)
    case "etape":
      return await cocherEtape(ctx, body)
    case "expliquer":
      return await expliquer(ctx, body)
    case "recurrence_creer":
      return await creerRecurrence(ctx, body)
    case "recurrence_supprimer":
      return await supprimerRecurrence(ctx, body)
    case "jeton":
      return await nouveauJeton(ctx)
    case "reglages":
      return await enregistrerReglages(ctx, body)
    case "cle_notifications":
      return cleNotifications()
    case "abonner":
      return await abonner(ctx, body)
    case "desabonner":
      return await desabonner(ctx, body)
    case "tester_notification":
      return await testerNotification(ctx)
    default:
      return json(400, { error: "Action inconnue" })
  }
}

/** Rôle annoncé par un JWT, sans vérifier sa signature (null si illisible). */
const roleAnnonce = (jwt: string): string | null => {
  try {
    const partie = jwt.split(".")[1]
    const texte = atob(partie.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(partie.length / 4) * 4, "="))
    const role = JSON.parse(texte)?.role
    return typeof role === "string" ? role : null
  } catch {
    return null
  }
}

/**
 * Appel du cron en service role. La clé du cron (rangée dans le coffre) peut différer
 * de SUPABASE_SERVICE_ROLE_KEY quand le projet a de nouvelles clés d'API : un JWT
 * qui se dit service_role est alors vérifié par PostgREST, sur une table que seule
 * la service_role peut lire.
 */
async function appelSysteme(authHeader: string | null, supabaseUrl: string, serviceRoleKey: string): Promise<boolean> {
  if (!authHeader?.startsWith("Bearer ")) return false
  const jeton = authHeader.slice("Bearer ".length)
  if (jeton === serviceRoleKey) return true
  if (roleAnnonce(jeton) !== "service_role") return false
  const client = createClient(supabaseUrl, jeton, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await client.from("task_push_subscriptions").select("id", { head: true, count: "exact" })
  if (error) console.error(`[${TAG}] jeton service_role refusé`)
  return !error
}

const lireBody = async (req: Request): Promise<Body | null> => {
  try {
    const body = await req.json()
    return body && typeof body === "object" ? body as Body : null
  } catch {
    return null
  }
}

// ── Validation ───────────────────────────────────────────────────────────────

const lireTitre = (v: unknown): string | null => {
  if (typeof v !== "string") return null
  const titre = v.trim()
  return titre.length >= 1 && titre.length <= 200 ? titre : null
}

/** undefined : absent ; null : effacé ; string : valeur. false : invalide. */
const lireNotes = (v: unknown): string | null | undefined | false => {
  if (v === undefined) return undefined
  if (v === null) return null
  if (typeof v !== "string") return false
  const notes = v.trim()
  if (notes.length > 2000) return false
  return notes === "" ? null : notes
}

const lireDeadline = (v: unknown): string | null | undefined | false => {
  if (v === undefined) return undefined
  if (v === null || v === "") return null
  return estDate(v) ? v : false
}

/** undefined : absent. false : invalide. */
const lirePriorite = (v: unknown): Priorite | undefined | false => {
  if (v === undefined) return undefined
  return PRIORITES.includes(v as Priorite) ? v as Priorite : false
}

const estPoints = (v: unknown): v is 1 | 2 | 3 => v === 1 || v === 2 || v === 3

const lireId = (v: unknown): string | null => typeof v === "string" && UUID.test(v) ? v : null

// ── Données ──────────────────────────────────────────────────────────────────

async function chargerTache(ctx: Ctx, id: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await ctx.admin
    .from("task_items").select(COLONNES).eq("user_id", ctx.userId).eq("id", id).maybeSingle()
  if (error) throw new Error(`task_items: ${error.message}`)
  return data
}

/** Réglages du compte, créés avec les valeurs par défaut au premier passage. */
async function chargerCapacite(ctx: Ctx): Promise<Capacite> {
  const { error: insertError } = await ctx.admin
    .from("task_settings")
    .upsert({ user_id: ctx.userId }, { onConflict: "user_id", ignoreDuplicates: true })
  if (insertError) throw new Error(`task_settings insert: ${insertError.message}`)
  const { data, error } = await ctx.admin
    .from("task_settings").select("weekday_capacity, weekend_capacity").eq("user_id", ctx.userId).single()
  if (error) throw new Error(`task_settings: ${error.message}`)
  return { semaine: data.weekday_capacity, weekend: data.weekend_capacity }
}

/** Tâches utiles au planificateur : à faire, et faites prévues ou faites à partir d'aujourd'hui. */
async function chargerPourPlan(ctx: Ctx, aujourdhui: string): Promise<Tache[]> {
  const { data, error } = await ctx.admin
    .from("task_items")
    .select(COLONNES_PLAN)
    .eq("user_id", ctx.userId)
    .or(`status.eq.todo,scheduled_date.gte.${aujourdhui},done_on.gte.${aujourdhui}`)
  if (error) throw new Error(`task_items plan: ${error.message}`)
  return (data ?? []) as Tache[]
}

/** Recalcule les jours et n'écrit que les tâches qui changent de jour. */
async function replanifier(
  ctx: Ctx,
  journeeLancee: boolean,
  epinglee?: Options["epinglee"],
): Promise<void> {
  const aujourdhui = todayISO()
  const [taches, capacite] = await Promise.all([chargerPourPlan(ctx, aujourdhui), chargerCapacite(ctx)])
  const placements = planifier(taches, capacite, { aujourdhui, journeeLancee, epinglee })
  const avant = new Map(taches.map((t) => [t.id, t.scheduled_date]))
  const changements = [...placements].filter(([id, p]) => avant.get(id) !== p.scheduled_date)
  // Une tâche qui arrive sur un jour en prend la dernière place, dans l'ordre du calcul.
  const arrivee = Date.now() / 1000
  for (const [i, [id, p]] of changements.entries()) {
    const { error } = await ctx.admin
      .from("task_items")
      .update({ scheduled_date: p.scheduled_date, position: arrivee + i / 1000, updated_at: new Date().toISOString() })
      .eq("user_id", ctx.userId)
      .eq("id", id)
    if (error) throw new Error(`task_items replanification: ${error.message}`)
  }
}

/** Replanifie puis relit la tâche touchée pour la renvoyer au front. */
async function reponseApres(ctx: Ctx, id: string, journeeLancee = true): Promise<Response> {
  await replanifier(ctx, journeeLancee)
  const tache = await chargerTache(ctx, id)
  return json(200, { tache })
}

// ── IA ───────────────────────────────────────────────────────────────────────

interface Listee {
  id: string
  title: string
  scheduled_date: string | null
}

/** Tâches à faire montrées au modèle pour cocher, déplacer ou supprimer, les plus proches d'abord. */
async function chargerListe(ctx: Ctx): Promise<Listee[]> {
  const { data, error } = await ctx.admin
    .from("task_items")
    .select("id, title, scheduled_date")
    .eq("user_id", ctx.userId)
    .eq("status", "todo")
    .order("scheduled_date", { ascending: true, nullsFirst: true })
    .order("created_at")
    .limit(MAX_TACHES_LISTEES)
  if (error) throw new Error(`task_items liste: ${error.message}`)
  return (data ?? []) as Listee[]
}

const pourLeModele = (liste: Listee[]) => liste.map((t) => ({ titre: t.title, jour: t.scheduled_date }))

/**
 * Lit une phrase libre (vocal, champ d'un jour) : ajouter une ou plusieurs tâches, en
 * cocher, en déplacer, en supprimer, ou lister un jour. Si l'IA ne répond pas à temps
 * ou mal, la phrase devient une tâche à ajouter, qui compte pour 2 points.
 */
async function lirePhrase(texte: string, aujourdhui: string, liste: Listee[]): Promise<Commande> {
  try {
    const brut = await anthropicSimple({
      model: MODELE_ESTIMATION,
      system: SYSTEME_COMMANDE,
      messages: [{ role: "user", content: messageCommande(texte, aujourdhui, pourLeModele(liste)) }],
      max_tokens: 1500,
      timeoutMs: ANALYSE_TIMEOUT_MS,
    })
    const commande = lireCommande(brut, aujourdhui, liste.length)
    if (commande) return commande
    console.error(`[${TAG}] commande illisible`)
  } catch (err) {
    console.error(`[${TAG}] commande`, errorMessage(err))
  }
  return commandeDeSecours(texte)
}

// ── Actions ──────────────────────────────────────────────────────────────────

const lireTexte = (v: unknown): string | null => {
  if (typeof v !== "string") return null
  const texte = v.trim()
  return texte.length >= 1 && texte.length <= 500 ? texte : null
}

/**
 * Consignes pour lire la phrase ailleurs (modèle d'Apple dans le Raccourci) : le même
 * texte que celui envoyé à Claude, liste des tâches comprise. La réponse revient par
 * `ajouter { commande }`.
 */
async function consignes(ctx: Ctx, body: Body): Promise<Response> {
  const texte = lireTexte(body.texte ?? body.title)
  if (!texte) return json(400, BAD_INPUT)
  const liste = await chargerListe(ctx)
  return json(200, { prompt: `${SYSTEME_COMMANDE}\n\n${messageCommande(texte, todayISO(), pourLeModele(liste))}` })
}

/**
 * Une phrase libre (`texte`, ou `title` pour le Raccourci Siri), ou une `commande` déjà
 * lue par le Raccourci (même format que la réponse du modèle, vérifiée pareil).
 * - `jour` (champ d'un jour de la liste) : jour des tâches ajoutées sans jour dit,
 *   fixées si `fixe`, sinon posées là pour ce calcul.
 * Réponse { message, tache? } : la phrase lue par Siri ou affichée par l'app.
 */
async function ajouter(ctx: Ctx, body: Body): Promise<Response> {
  const texte = body.texte ?? body.title
  const lu = texte === undefined ? null : lireTexte(texte)
  const aujourdhui = todayISO()
  const jourChamp = body.jour ?? null
  if (
    (texte !== undefined && !lu) ||
    (!lu && (body.commande === undefined || body.commande === null)) ||
    (jourChamp !== null && (!estDate(jourChamp) || jourChamp < aujourdhui)) ||
    (body.fixe !== undefined && typeof body.fixe !== "boolean")
  ) return json(400, BAD_INPUT)

  const liste = await chargerListe(ctx)
  let commande: Commande | null = null
  if (body.commande !== undefined && body.commande !== null) {
    commande = verifierCommande(body.commande, aujourdhui, liste.length)
    if (!commande && !lu) return json(400, BAD_INPUT)
  }
  commande ??= await lirePhrase(lu!, aujourdhui, liste)

  switch (commande.intention) {
    case "ajouter":
      return await ajouterTaches(ctx, commande.taches, {
        aujourdhui,
        jourChamp: jourChamp as string | null,
        fixe: body.fixe === true,
      })
    case "terminer": {
      const cibles = commande.cibles.map((c) => liste[c - 1])
      for (const t of cibles) await terminerId(ctx, t.id, t.scheduled_date)
      return json(200, { message: phraseCibles("terminer", cibles.map((t) => t.title)) })
    }
    case "supprimer": {
      const cibles = commande.cibles.map((c) => liste[c - 1])
      for (const t of cibles) {
        const { error } = await ctx.admin.from("task_items").delete().eq("user_id", ctx.userId).eq("id", t.id)
        if (error) throw new Error(`task_items delete: ${error.message}`)
      }
      if (cibles.length > 0) await replanifier(ctx, true)
      return json(200, { message: phraseCibles("supprimer", cibles.map((t) => t.title)) })
    }
    case "deplacer": {
      const cibles = commande.cibles.map((c) => liste[c - 1])
      for (const t of cibles) await deplacerId(ctx, t.id, commande.jour)
      return json(200, { message: phraseCibles("deplacer", cibles.map((t) => t.title), commande.jour, aujourdhui) })
    }
    case "lister": {
      const titres = await titresDuJour(ctx, commande.jour, aujourdhui)
      return json(200, { message: phraseListe(titres, commande.jour, aujourdhui) })
    }
  }
}

/** Tâches à faire d'un jour ; aujourd'hui compte aussi les tâches en retard ou pas encore placées. */
async function titresDuJour(ctx: Ctx, jour: string, aujourdhui: string): Promise<string[]> {
  let requete = ctx.admin.from("task_items").select("title").eq("user_id", ctx.userId).eq("status", "todo")
  requete = jour === aujourdhui
    ? requete.or(`scheduled_date.is.null,scheduled_date.lte.${aujourdhui}`)
    : requete.eq("scheduled_date", jour)
  const { data, error } = await requete.order("created_at")
  if (error) throw new Error(`task_items du jour: ${error.message}`)
  return (data ?? []).map((t: { title: string }) => t.title)
}

/** Ajoute les tâches dites (et leurs récurrences), replanifie, puis dit ce qui a été fait. */
async function ajouterTaches(
  ctx: Ctx,
  taches: TacheDite[],
  contexte: { aujourdhui: string; jourChamp: string | null; fixe: boolean },
): Promise<Response> {
  const maintenant = new Date()
  const epinglees: Epinglee[] = []
  const ajouts: { id: string; tache: TacheDite; remind_at: string | null }[] = []
  for (const t of taches) {
    const pose = poseDe(t, { ...contexte, maintenant }, instantParis)
    let recurrenceId: string | null = null
    if (t.recurrence) {
      const { data, error } = await ctx.admin
        .from("task_recurrences")
        .insert({
          user_id: ctx.userId,
          title: t.titre,
          points: t.points ?? 2,
          interval_unit: t.recurrence.unite,
          interval_count: t.recurrence.nombre,
          next_on: pose.prochaine,
        })
        .select("id")
        .single()
      if (error) throw new Error(`task_recurrences insert: ${error.message}`)
      recurrenceId = data.id
    }
    const { data, error } = await ctx.admin
      .from("task_items")
      .insert({
        user_id: ctx.userId,
        title: t.titre,
        notes: t.precisions,
        deadline: pose.deadline,
        priority: t.priorite,
        points: t.points,
        points_source: "ia",
        fixed: pose.fixed,
        scheduled_date: pose.scheduled_date,
        remind_at: pose.remind_at,
        recurrence_id: recurrenceId,
      })
      .select("id")
      .single()
    if (error) throw new Error(`task_items insert: ${error.message}`)
    if (pose.epinglee) epinglees.push({ id: data.id, jour: pose.epinglee })
    ajouts.push({ id: data.id, tache: t, remind_at: pose.remind_at })
  }

  await replanifier(ctx, true, epinglees)
  const tache = await chargerTache(ctx, ajouts[0].id)
  const message = phraseAjouts(
    ajouts.map((a, i) => ({
      titre: a.tache.titre,
      jour: i === 0 ? (tache?.scheduled_date as string | null) ?? null : null,
      rappel: a.remind_at,
      recurrence: a.tache.recurrence,
    })),
    contexte.aujourdhui,
  )
  return json(200, { tache, message })
}

/** « 2026-12-03T09:00 » (heure de Paris, champ datetime-local) en instant ISO, null si invalide. */
const lireRappel = (v: unknown): string | null => {
  if (typeof v !== "string") return null
  const [jour, heure] = v.split("T")
  if (!estDate(jour) || !estHeure(heure?.slice(0, 5))) return null
  return instantParis(jour, heure.slice(0, 5)).toISOString()
}

async function modifier(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const champs: Record<string, unknown> = {}
  if (body.title !== undefined) {
    const titre = lireTitre(body.title)
    if (!titre) return json(400, BAD_INPUT)
    champs.title = titre
  }
  const notes = lireNotes(body.notes)
  const deadline = lireDeadline(body.deadline)
  if (notes === false || deadline === false) return json(400, BAD_INPUT)
  if (notes !== undefined) champs.notes = notes
  if (deadline !== undefined) champs.deadline = deadline
  const priorite = lirePriorite(body.priority)
  if (priorite === false) return json(400, BAD_INPUT)
  if (priorite !== undefined) champs.priority = priorite
  if (body.points !== undefined) {
    if (!estPoints(body.points)) return json(400, BAD_INPUT)
    champs.points = body.points
    champs.points_source = "manuel"
  }
  if (body.fixe !== undefined) {
    if (typeof body.fixe !== "boolean") return json(400, BAD_INPUT)
    champs.fixed = body.fixe
    if (body.fixe) {
      // Jour fixe : celui donné, sinon le jour où la tâche est déjà.
      if (body.jour !== undefined) {
        if (!estDate(body.jour) || body.jour < todayISO()) return json(400, BAD_INPUT)
        champs.scheduled_date = body.jour
        champs.position = Date.now() / 1000
      } else {
        const tache = await chargerTache(ctx, id)
        if (!tache) return json(404, NOT_FOUND)
        if (!tache.scheduled_date || (tache.scheduled_date as string) < todayISO()) {
          champs.scheduled_date = todayISO()
          champs.position = Date.now() / 1000
        }
      }
    }
  }
  if (body.rappel !== undefined) {
    const rappel = body.rappel === null ? null : lireRappel(body.rappel)
    if (body.rappel !== null && !rappel) return json(400, BAD_INPUT)
    champs.remind_at = rappel
    champs.reminded_at = null
  }
  if (Object.keys(champs).length === 0) return json(400, BAD_INPUT)

  const { data, error } = await ctx.admin
    .from("task_items")
    .update({ ...champs, updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select("id")
    .maybeSingle()
  if (error) throw new Error(`task_items update: ${error.message}`)
  if (!data) return json(404, NOT_FOUND)
  return await reponseApres(ctx, id)
}

/**
 * Tâche glissée à la main sur un jour (aujourd'hui ou après) : posée là en premier,
 * les autres tâches de ce jour se décalent si besoin. Elle redevient automatique
 * aux calculs suivants.
 */
async function deplacer(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  const jour = body.jour
  // `avant` : la tâche devant laquelle poser celle-ci ; null : en dernier ; absent : la
  // tâche garde sa place si elle reste sur son jour, sinon elle va en dernier.
  const avant = body.avant === undefined || body.avant === null ? body.avant : lireId(body.avant)
  if (!id || !estDate(jour) || jour < todayISO() || (body.avant != null && !avant) || avant === id) {
    return json(400, BAD_INPUT)
  }
  const tache = await chargerTache(ctx, id)
  if (!tache) return json(404, NOT_FOUND)
  if (tache.status !== "todo") return json(400, BAD_INPUT)
  if (tache.scheduled_date !== jour) await deplacerId(ctx, id, jour, tache.fixed === true)
  if (avant !== undefined) await placerDansJour(ctx, id, jour, avant as string | null)
  return json(200, { tache: await chargerTache(ctx, id) })
}

/**
 * Place une tâche dans son jour : juste devant `avant` (au milieu des positions de ses
 * deux voisines), ou en dernier si `avant` est null ou n'est pas sur ce jour.
 */
async function placerDansJour(ctx: Ctx, id: string, jour: string, avant: string | null): Promise<void> {
  // Aujourd'hui, l'accueil montre aussi les tâches à faire en retard ou pas placées.
  const duJour = jour === todayISO()
    ? `scheduled_date.eq.${jour},and(status.eq.todo,or(scheduled_date.lt.${jour},scheduled_date.is.null))`
    : `scheduled_date.eq.${jour}`
  const { data, error } = await ctx.admin
    .from("task_items")
    .select("id, position")
    .eq("user_id", ctx.userId)
    .or(duJour)
    .neq("id", id)
    .order("position")
    .order("created_at")
  if (error) throw new Error(`task_items jour: ${error.message}`)
  const voisines = (data ?? []) as { id: string; position: number }[]
  const position = positionEntre(voisines, avant)
  const { error: erreurMaj } = await ctx.admin
    .from("task_items")
    .update({ position, updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
    .eq("id", id)
  if (erreurMaj) throw new Error(`task_items position: ${erreurMaj.message}`)
}

/** Déplace une tâche à faire ; `fixee` lu en base s'il n'est pas donné. */
async function deplacerId(ctx: Ctx, id: string, jour: string, fixee?: boolean): Promise<void> {
  if (fixee === undefined) fixee = (await chargerTache(ctx, id))?.fixed === true
  if (fixee) {
    // Tâche à jour fixe : elle reste fixée, sur le nouveau jour, en dernier.
    const { error } = await ctx.admin
      .from("task_items")
      .update({ scheduled_date: jour, position: Date.now() / 1000, updated_at: new Date().toISOString() })
      .eq("user_id", ctx.userId)
      .eq("id", id)
    if (error) throw new Error(`task_items déplacer: ${error.message}`)
    await replanifier(ctx, true)
  } else {
    await replanifier(ctx, true, { id, jour })
  }
}

/** Une tâche faite garde son jour prévu (sa place reste prise) ; sans jour, elle prend aujourd'hui. */
async function terminer(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const tache = await chargerTache(ctx, id)
  if (!tache) return json(404, NOT_FOUND)
  if (tache.status === "done") return json(200, { tache })
  return json(200, { tache: await terminerId(ctx, id, (tache.scheduled_date as string | null) ?? null) })
}

async function terminerId(ctx: Ctx, id: string, jourPrevu: string | null): Promise<Record<string, unknown>> {
  const aujourdhui = todayISO()
  const { data, error } = await ctx.admin
    .from("task_items")
    .update({
      status: "done",
      done_on: aujourdhui,
      scheduled_date: jourPrevu ?? aujourdhui,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select(COLONNES)
    .single()
  if (error) throw new Error(`task_items terminer: ${error.message}`)
  return data
}

async function rouvrir(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const { data, error } = await ctx.admin
    .from("task_items")
    .update({ status: "todo", done_on: null, updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select("id")
    .maybeSingle()
  if (error) throw new Error(`task_items rouvrir: ${error.message}`)
  if (!data) return json(404, NOT_FOUND)
  return await reponseApres(ctx, id)
}

async function supprimer(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const { data, error } = await ctx.admin
    .from("task_items").delete().eq("user_id", ctx.userId).eq("id", id).select("id").maybeSingle()
  if (error) throw new Error(`task_items delete: ${error.message}`)
  if (!data) return json(404, NOT_FOUND)
  await replanifier(ctx, true)
  return json(200, { supprimee: true })
}

async function cocherEtape(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  const index = body.index
  if (!id || typeof index !== "number" || !Number.isInteger(index) || typeof body.fait !== "boolean") {
    return json(400, BAD_INPUT)
  }
  const tache = await chargerTache(ctx, id)
  if (!tache) return json(404, NOT_FOUND)
  const etapes = Array.isArray(tache.steps) ? [...tache.steps as Etape[]] : []
  if (index < 0 || index >= etapes.length) return json(400, BAD_INPUT)
  etapes[index] = { ...etapes[index], fait: body.fait }
  const { data, error } = await ctx.admin
    .from("task_items")
    .update({ steps: etapes, updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select(COLONNES)
    .single()
  if (error) throw new Error(`task_items étape: ${error.message}`)
  return json(200, { tache: data })
}

/** Sous-étapes et explication, préparées une seule fois puis gardées. */
async function expliquer(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const tache = await chargerTache(ctx, id)
  if (!tache) return json(404, NOT_FOUND)
  if (tache.explanation) return json(200, { tache })

  let resultat: ReturnType<typeof lireExplication> = null
  try {
    const brut = await anthropicSimple({
      model: MODELE_EXPLICATION,
      system: SYSTEME_EXPLICATION,
      messages: [{
        role: "user",
        content: messageExplication(tache.title as string, (tache.notes as string | null) ?? null),
      }],
      max_tokens: 1500,
      timeoutMs: EXPLICATION_TIMEOUT_MS,
    })
    resultat = lireExplication(brut)
    if (!resultat) console.error(`[${TAG}] explication illisible`)
  } catch (err) {
    console.error(`[${TAG}] explication`, errorMessage(err))
  }
  if (!resultat) return json(502, NO_EXPLANATION)

  const { data, error } = await ctx.admin
    .from("task_items")
    .update({ steps: resultat.etapes, explanation: resultat.explication, updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select(COLONNES)
    .single()
  if (error) throw new Error(`task_items explication: ${error.message}`)
  return json(200, { tache: data })
}

async function creerRecurrence(ctx: Ctx, body: Body): Promise<Response> {
  const titre = lireTitre(body.title)
  const unite = body.interval_unit
  const nombre = body.interval_count
  const debut = body.next_on
  if (
    !titre || !estPoints(body.points) || !UNITES.includes(unite as Unite) ||
    typeof nombre !== "number" || !Number.isInteger(nombre) || nombre < 1 || nombre > 365 ||
    !estDate(debut) || debut < todayISO()
  ) return json(400, BAD_INPUT)

  const { data, error } = await ctx.admin
    .from("task_recurrences")
    .insert({
      user_id: ctx.userId,
      title: titre,
      points: body.points,
      interval_unit: unite,
      interval_count: nombre,
      next_on: debut,
    })
    .select("*")
    .single()
  if (error) throw new Error(`task_recurrences insert: ${error.message}`)
  // Première échéance aujourd'hui : la tâche est créée tout de suite, sans attendre la nuit.
  if (debut === todayISO()) await echeancesDuCompte(ctx, todayISO())
  await replanifier(ctx, true)
  return json(200, { recurrence: data })
}

/** Arrête une récurrence : les tâches déjà créées restent. */
async function supprimerRecurrence(ctx: Ctx, body: Body): Promise<Response> {
  const id = lireId(body.id)
  if (!id) return json(400, BAD_INPUT)
  const { data, error } = await ctx.admin
    .from("task_recurrences").delete().eq("user_id", ctx.userId).eq("id", id).select("id").maybeSingle()
  if (error) throw new Error(`task_recurrences delete: ${error.message}`)
  if (!data) return json(404, { error: "Récurrence introuvable" })
  return json(200, { supprimee: true })
}

const estCapacite = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 10

/** Points par jour (semaine, weekend) : les tâches à venir sont replacées. */
async function enregistrerReglages(ctx: Ctx, body: Body): Promise<Response> {
  if (!estCapacite(body.weekday_capacity) || !estCapacite(body.weekend_capacity)) return json(400, BAD_INPUT)
  await chargerCapacite(ctx)
  const { error } = await ctx.admin
    .from("task_settings")
    .update({
      weekday_capacity: body.weekday_capacity,
      weekend_capacity: body.weekend_capacity,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", ctx.userId)
  if (error) throw new Error(`task_settings réglages: ${error.message}`)
  await replanifier(ctx, true)
  return json(200, { weekday_capacity: body.weekday_capacity, weekend_capacity: body.weekend_capacity })
}

// ── Jeton du Raccourci Siri ──────────────────────────────────────────────────

const sha256 = async (texte: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

/** Nouveau jeton, montré une seule fois : seul son hash est gardé, l'ancien cesse de marcher. */
async function nouveauJeton(ctx: Ctx): Promise<Response> {
  await chargerCapacite(ctx)
  const octets = crypto.getRandomValues(new Uint8Array(32))
  const jeton = btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  const { error } = await ctx.admin
    .from("task_settings")
    .update({ shortcut_token_hash: await sha256(jeton), updated_at: new Date().toISOString() })
    .eq("user_id", ctx.userId)
  if (error) throw new Error(`task_settings jeton: ${error.message}`)
  return json(200, { jeton })
}

async function userDuJeton(admin: SupabaseClient, jeton: string): Promise<string | null> {
  if (jeton.length < 20 || jeton.length > 100) return null
  const { data, error } = await admin
    .from("task_settings").select("user_id").eq("shortcut_token_hash", await sha256(jeton)).maybeSingle()
  if (error) throw new Error(`task_settings jeton: ${error.message}`)
  return data?.user_id ?? null
}

// ── Rappels (Web Push) ──────────────────────────────────────────────────────

/** Clés VAPID des secrets de la fonction, ou null si elles manquent. */
const lireVapid = (): CleVapid | null => {
  const publique = Deno.env.get("VAPID_PUBLIC_KEY")
  const privee = Deno.env.get("VAPID_PRIVATE_KEY")
  const sujet = Deno.env.get("VAPID_SUBJECT")
  return publique && privee && sujet ? { publique, privee, sujet } : null
}

/** Clé publique à donner au navigateur pour s'abonner. */
function cleNotifications(): Response {
  const vapid = lireVapid()
  if (!vapid) return json(503, SANS_NOTIFICATIONS)
  return json(200, { cle: vapid.publique })
}

const BASE64URL = /^[A-Za-z0-9_-]+$/

async function abonner(ctx: Ctx, body: Body): Promise<Response> {
  const { endpoint, p256dh, auth } = body
  let url: URL | null = null
  try {
    url = typeof endpoint === "string" ? new URL(endpoint) : null
  } catch {
    url = null
  }
  if (
    !url || url.protocol !== "https:" || (endpoint as string).length > 1000 ||
    typeof p256dh !== "string" || !BASE64URL.test(p256dh) || p256dh.length > 200 ||
    typeof auth !== "string" || !BASE64URL.test(auth) || auth.length > 100
  ) return json(400, BAD_INPUT)
  const { error } = await ctx.admin
    .from("task_push_subscriptions")
    .upsert({ user_id: ctx.userId, endpoint, p256dh, auth }, { onConflict: "endpoint" })
  if (error) throw new Error(`task_push_subscriptions upsert: ${error.message}`)
  // Le compte existe pour le cron des rappels, qui parcourt task_settings.
  await chargerCapacite(ctx)
  return json(200, { abonne: true })
}

async function desabonner(ctx: Ctx, body: Body): Promise<Response> {
  if (typeof body.endpoint !== "string") return json(400, BAD_INPUT)
  const { error } = await ctx.admin
    .from("task_push_subscriptions").delete().eq("user_id", ctx.userId).eq("endpoint", body.endpoint)
  if (error) throw new Error(`task_push_subscriptions delete: ${error.message}`)
  return json(200, { abonne: false })
}

/** Envoie un message à tous les appareils d'un compte ; les abonnements expirés sont retirés. */
async function envoyerAuCompte(
  admin: SupabaseClient,
  userId: string,
  message: { titre: string; texte: string },
  vapid: CleVapid,
): Promise<{ envoyes: number; echecs: number }> {
  const { data, error } = await admin
    .from("task_push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId)
  if (error) throw new Error(`task_push_subscriptions: ${error.message}`)
  const charge = JSON.stringify({ ...message, url: "/taches/" })
  let envoyes = 0
  let echecs = 0
  for (const abonnement of (data ?? []) as Abonnement[]) {
    const resultat = await envoyer(abonnement, charge, vapid)
    if (resultat === "envoye") envoyes += 1
    else if (resultat === "expire") {
      await admin.from("task_push_subscriptions").delete().eq("endpoint", abonnement.endpoint)
    } else echecs += 1
  }
  if (echecs > 0) console.error(`[${TAG}] rappel ${userId} : ${echecs} envoi(s) en échec`)
  return { envoyes, echecs }
}

async function testerNotification(ctx: Ctx): Promise<Response> {
  const vapid = lireVapid()
  if (!vapid) return json(503, SANS_NOTIFICATIONS)
  const { envoyes } = await envoyerAuCompte(ctx.admin, ctx.userId, {
    titre: "Rappel de test",
    texte: "Les rappels de Tâches arrivent bien sur cet appareil.",
  }, vapid)
  return json(200, { envoyes })
}

/**
 * Cron toutes les 5 minutes : pour chaque compte dont c'est l'heure du rappel (18h en semaine,
 * 9h le week-end par défaut, heure de Paris), les tâches encore à faire aujourd'hui.
 * Rien n'est envoyé s'il n'en reste aucune.
 */
async function notifier(admin: SupabaseClient): Promise<{ comptes: number; envoyes: number }> {
  const vapid = lireVapid()
  if (!vapid) {
    console.error(`[${TAG}] rappels : clés VAPID absentes`)
    return { comptes: 0, envoyes: 0 }
  }
  const maintenant = new Date()
  const { jour } = momentParis(maintenant)
  const { data, error } = await admin.from("task_settings").select("user_id, notify_weekday_at, notify_weekend_at")
  if (error) throw new Error(`task_settings: ${error.message}`)
  let comptes = 0
  let envoyes = 0
  for (const reglages of data ?? []) {
    if (!estHeureDuRappel(maintenant, reglages)) continue
    try {
      const { data: taches, error: erreurTaches } = await admin
        .from("task_items")
        .select("title, scheduled_date")
        .eq("user_id", reglages.user_id)
        .eq("status", "todo")
        .lte("scheduled_date", jour)
        .order("scheduled_date")
        .order("created_at")
      if (erreurTaches) throw new Error(`task_items rappel: ${erreurTaches.message}`)
      const message = texteRappel((taches ?? []).map((t: { title: string }) => t.title))
      if (!message) continue
      comptes += 1
      envoyes += (await envoyerAuCompte(admin, reglages.user_id, message, vapid)).envoyes
    } catch (err) {
      console.error(`[${TAG}] rappel ${reglages.user_id}`, errorMessage(err))
    }
  }
  envoyes += await rappelsDesTaches(admin, maintenant, vapid)
  return { comptes, envoyes }
}

/** Rappels à une heure précise : les tâches à faire dont l'heure est arrivée. */
async function rappelsDesTaches(admin: SupabaseClient, maintenant: Date, vapid: CleVapid): Promise<number> {
  const { data, error } = await admin
    .from("task_items")
    .select("id, user_id, title")
    .eq("status", "todo")
    .is("reminded_at", null)
    .lte("remind_at", maintenant.toISOString())
    .gte("remind_at", new Date(maintenant.getTime() - RETARD_MAX_RAPPEL_MS).toISOString())
  if (error) throw new Error(`task_items rappels: ${error.message}`)
  let envoyes = 0
  for (const t of data ?? []) {
    try {
      // Marquée d'abord : un échec d'envoi ne la renvoie pas toutes les 5 minutes.
      const { error: erreurMarque } = await admin
        .from("task_items").update({ reminded_at: maintenant.toISOString() }).eq("id", t.id)
      if (erreurMarque) throw new Error(`task_items reminded_at: ${erreurMarque.message}`)
      envoyes += (await envoyerAuCompte(admin, t.user_id, { titre: t.title, texte: "C'est l'heure." }, vapid)).envoyes
    } catch (err) {
      console.error(`[${TAG}] rappel de tâche ${t.id}`, errorMessage(err))
    }
  }
  return envoyes
}

// ── Nuit (cron) ──────────────────────────────────────────────────────────────

/** Crée les tâches des récurrences arrivées à échéance et avance leur prochaine date. */
async function echeancesDuCompte(ctx: Ctx, aujourdhui: string): Promise<void> {
  const { data, error } = await ctx.admin
    .from("task_recurrences")
    .select("id, title, points, interval_unit, interval_count, next_on")
    .eq("user_id", ctx.userId)
    .eq("active", true)
    .lte("next_on", aujourdhui)
  if (error) throw new Error(`task_recurrences: ${error.message}`)
  for (const r of data ?? []) {
    const { aCreer, prochaine } = echeancesArrivees(r.next_on, r.interval_unit, r.interval_count, aujourdhui)
    if (aCreer) {
      const { error: insertError } = await ctx.admin.from("task_items").insert({
        user_id: ctx.userId,
        title: r.title,
        points: r.points,
        points_source: "manuel",
        deadline: aCreer,
        recurrence_id: r.id,
      })
      if (insertError) throw new Error(`task_items récurrence: ${insertError.message}`)
    }
    const { error: updateError } = await ctx.admin
      .from("task_recurrences").update({ next_on: prochaine }).eq("id", r.id)
    if (updateError) throw new Error(`task_recurrences next_on: ${updateError.message}`)
  }
}

/** Tâches restées sur un jour passé : un report de plus, elles remontent dans l'ordre, défixées. */
async function reporterEnRetard(ctx: Ctx, aujourdhui: string): Promise<void> {
  const taches = await chargerPourPlan(ctx, aujourdhui)
  const enRetard = new Set(tachesEnRetard(taches, aujourdhui))
  for (const t of taches.filter((t) => enRetard.has(t.id))) {
    const { error } = await ctx.admin
      .from("task_items")
      // Un jour fixe passé sans être fait : la tâche redevient automatique.
      .update({ postpone_count: t.postpone_count + 1, fixed: false, updated_at: new Date().toISOString() })
      .eq("id", t.id)
    if (error) throw new Error(`task_items report: ${error.message}`)
  }
}

/** Recalcul de la nuit, compte par compte : reports, récurrences, puis la journée. */
async function nuit(admin: SupabaseClient): Promise<{ comptes: number; echecs: number }> {
  const aujourdhui = todayISO()
  const { data, error } = await admin.from("task_settings").select("user_id")
  if (error) throw new Error(`task_settings: ${error.message}`)
  let echecs = 0
  for (const { user_id } of data ?? []) {
    const ctx: Ctx = { admin, userId: user_id }
    try {
      await reporterEnRetard(ctx, aujourdhui)
      await echeancesDuCompte(ctx, aujourdhui)
      await replanifier(ctx, false)
    } catch (err) {
      // Un compte en échec n'empêche pas les autres.
      echecs += 1
      console.error(`[${TAG}] nuit ${user_id}`, errorMessage(err))
    }
  }
  return { comptes: (data ?? []).length, echecs }
}

Deno.serve(withCors(async (req) => {
  try {
    return await handleRequest(req)
  } catch (err) {
    return internalError(TAG, err)
  }
}))
