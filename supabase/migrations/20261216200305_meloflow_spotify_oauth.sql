-- Lot M0 de Meloflow : états OAuth PKCE en attente pour la connexion Spotify.
-- Même modèle que coros_oauth_state : seule la service_role y accède (Edge Function
-- spotify-oauth) et contourne la RLS, aucune policy n'est nécessaire. Les jetons
-- vont dans source_connections (provider 'spotify'), déjà réservée à la service_role.

create table public.spotify_oauth_state (
  state         text primary key,
  code_verifier text not null,
  user_id       uuid not null references auth.users(id) on delete cascade,
  return_path   text null,
  created_at    timestamptz not null default now(),
  -- Chemin interne seulement (même règle que _shared/sources/retour.ts).
  constraint spotify_oauth_state_return_path_check check (
    return_path is null or (
      left(return_path, 1) = '/'
      and position('//' in return_path) = 0
      and position(E'\\' in return_path) = 0
      and return_path !~ '[[:cntrl:]]'
      and char_length(return_path) <= 200
    )
  )
);

alter table public.spotify_oauth_state enable row level security;
revoke all on public.spotify_oauth_state from anon, authenticated;
grant select, insert, update, delete on public.spotify_oauth_state to service_role;

create index spotify_oauth_state_created_at_idx on public.spotify_oauth_state (created_at);
