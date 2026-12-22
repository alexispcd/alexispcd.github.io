import { useState, useEffect, useRef, Fragment } from 'react'
import { MapContainer, TileLayer, useMapEvents, Circle, Polyline, Marker } from 'react-leaflet'
import { useThemeCairn } from '../../ui/themeCairn'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useSearch } from './useSearch'
import { slopeColor } from './utils'
import { ZOOM_LIEU, garderLieu, vueDeRepli } from './lieu'
import ResultCard from './ResultCard'
import BottomBar from './BottomBar'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { space } from '../../styles/tokens'
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

// Clé CARTO Basemaps (exigée depuis l'automne 2026, sinon les tuiles affichent « API KEY
// REQUIRED ») : compte gratuit en usage non commercial, 5 millions de tuiles par mois.
// Publique par nature, comme toute clé de tuiles lue par le navigateur. Vide : URL sans clé.
const CLE_CARTO = 'cb1_5qj3_1_0b66e2e82fc48c7067974b4e'

// Sans réponse du téléphone après ce délai (ms), la carte s'ouvre sans la position.
const DELAI_POSITION = 10000

const centerIcon = L.divIcon({
  html: `<div style="width:14px;height:14px;background:#3d6b51;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 4px rgba(61,107,81,.2)"></div>`,
  className: '',
  iconAnchor: [7, 7],
})

const MapClickHandler = ({ onMapClick, disabled }) => {
  useMapEvents({
    click: (e) => { if (!disabled) onMapClick(e.latlng) },
  })
  return null
}

const Cotes = () => {
  const dark = useThemeCairn().palette.mode === 'dark'
  const mapRef = useRef(null)
  const [center, setCenter] = useState(null)
  // Vue de la carte sans position (refusée, en erreur, absente ou trop longue à venir).
  const [repli, setRepli] = useState(() => (navigator.geolocation ? null : vueDeRepli()))
  const choisi = useRef(false) // point touché : une position tardive ne déplace plus la carte
  const [activeIdx, setActiveIdx] = useState(0)
  const { phase, setPhase, status, results, params, setParam, hasCustomParams, search, cancel, reset } = useSearch()
  const attente = useFinAttente(phase === 'searching')

  // Désactive le scroll/overscroll de la page (iOS bounce notamment)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.style.overscrollBehavior = 'none'
    return () => {
      document.body.style.overflow = prev
      document.body.style.overscrollBehavior = ''
    }
  }, [])

  // Géolocalisation au démarrage
  useEffect(() => {
    if (!navigator.geolocation) return undefined
    let annule = false
    const passerAuRepli = () => { if (!annule) setRepli((r) => r ?? vueDeRepli()) }
    const minuterie = setTimeout(passerAuRepli, DELAI_POSITION)
    navigator.geolocation.getCurrentPosition((pos) => {
      clearTimeout(minuterie)
      if (annule || choisi.current) return
      const lieu = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      garderLieu(lieu)
      setCenter(lieu)
      // Carte déjà ouverte sur le repli : elle rejoint la position arrivée après coup.
      mapRef.current?.setView([lieu.lat, lieu.lng], ZOOM_LIEU)
    }, passerAuRepli)
    return () => {
      annule = true
      clearTimeout(minuterie)
    }
  }, [])

  // Zoom auto sur le segment actif
  useEffect(() => {
    if (phase !== 'results' || !results[activeIdx] || !mapRef.current) return
    const bounds = results[activeIdx].coords.map(c => [c.lat, c.lon])
    mapRef.current.fitBounds(bounds, { padding: [80, 80], maxZoom: 16 })
  }, [activeIdx, phase, results])

  const handleMapClick = (latlng) => {
    if (phase === 'idle' || phase === 'placed') {
      choisi.current = true
      garderLieu(latlng)
      setCenter(latlng)
      setPhase('placed')
    }
  }

  const handleSearch = () => {
    if (!center) return
    setActiveIdx(0)
    search(center)
  }

  const handleReset = () => {
    reset()
    setPhase('placed')
    setActiveIdx(0)
  }

  const handlePolylineClick = (e, i) => {
    L.DomEvent.stopPropagation(e)
    setActiveIdx(i)
  }

  const vue = center ?? repli
  const isMapClickable = phase === 'idle' || phase === 'placed'

  return (
    <Boite sx={{ height: '100%', width: '100%', position: 'relative', overflow: 'hidden' }}>
      {/* Pas de grand titre sur la carte : le h1 est réservé aux lecteurs d'écran. */}
      <Boite component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', m: 0, overflow: 'hidden', clipPath: 'inset(50%)' }}>Côtes</Boite>

      {/* ── CARTE ── */}
      {vue ? (
        <MapContainer
          center={[vue.lat, vue.lng]}
          zoom={vue.zoom ?? ZOOM_LIEU}
          style={{ height: '100%', width: '100%' }}
          ref={mapRef}
          zoomControl={false}
        >
          <TileLayer
            url={`https://{s}.basemaps.cartocdn.com/${dark ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png${CLE_CARTO ? `?key=${CLE_CARTO}` : ''}`}
            attribution="© OpenStreetMap, © CARTO"
          />
          <MapClickHandler onMapClick={handleMapClick} disabled={!isMapClickable} />

          {/* Pin centre */}
          {center && <Marker position={[center.lat, center.lng]} icon={centerIcon} />}

          {/* Cercle rayon */}
          {center && (phase === 'placed' || phase === 'searching') && (
            <Circle
              center={[center.lat, center.lng]}
              radius={params.radius}
              pathOptions={{ color: '#3d6b51', fillColor: '#3d6b51', fillOpacity: 0.05, weight: 1, dashArray: '6,6' }}
            />
          )}

          {/* Segments */}
          {results.map((r, i) => {
            const positions = r.coords.map(c => [c.lat, c.lon])
            return (
              <Fragment key={i}>
                <Polyline
                  positions={positions}
                  pathOptions={{
                    color: slopeColor(parseFloat(r.slope)),
                    weight: activeIdx === i ? 6 : 4,
                    opacity: activeIdx === i ? 1 : 0.3,
                    interactive: false,
                  }}
                />
                <Polyline
                  positions={positions}
                  pathOptions={{ color: '#000', weight: 20, opacity: 0.001 }}
                  eventHandlers={{ click: (e) => handlePolylineClick(e, i) }}
                />
              </Fragment>
            )
          })}
        </MapContainer>
      ) : (
        <Boite sx={{ height: '100%', bgcolor: 'bg' }} />
      )}


      {/* ── LOADER overlay ── */}
      {attente.visible && (
        <Boite sx={{
          position: 'absolute', inset: 0, zIndex: 1002,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          bgcolor: 'transparent',
          pointerEvents: 'none',
          gap: space[16],
        }}>
          <BarreAttente place="section" duree={DUREES.rechercheCotes} {...attente} sx={{ width: '160px' }} />
          <Texte
            variant="corps-fort"
            sx={{
              color: 'ink',
              textShadow: dark
                ? '0 1px 4px rgba(0,0,0,0.9)'
                : '0 1px 4px rgba(255,255,255,0.9)',
            }}
          >
            {status}
          </Texte>
        </Boite>
      )}

      {/* ── RESULT CARD ── */}
      {phase === 'results' && results.length > 0 && (
        <ResultCard
          results={results}
          activeIdx={activeIdx}
          setActiveIdx={setActiveIdx}
        />
      )}

      {/* ── BOTTOM BAR ── */}
      <BottomBar
        phase={phase}
        onSearch={handleSearch}
        onCancel={cancel}
        onReset={handleReset}
        hasCustomParams={hasCustomParams}
        params={params}
        setParam={setParam}
      />


    </Boite>
  )
}

export default Cotes