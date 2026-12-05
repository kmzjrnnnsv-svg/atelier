import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { nachladen } from './lib/nachladen'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ProtectedRoute, CMSRoute, AdminRoute, BusinessRoute, ShopRoute, StartRoute } from './components/ProtectedRoute'
import BaldDa from './screens/BaldDa'
import { useSeitentitelStore } from './store/seitentitel'
import { LADEN_OFFEN, VORSCHAU_SCHLUESSEL } from './lib/freigaben'
import BottomNav from './components/BottomNav'
import RefErfassung from './components/RefErfassung'
import VermittlerBanner from './components/VermittlerBanner'
import OwnerBanner from './components/OwnerBanner'
import CookieHinweis from './components/CookieHinweis'
import NewsletterBanner from './components/NewsletterBanner'
import TopBar from './components/TopBar'
import Footer from './components/Footer'
import useStore from './store/store'
import ErrorBoundary from './components/ErrorBoundary'
import StartBanner from './components/StartBanner'
import { Capacitor } from '@capacitor/core'
import useDeviceInfo from './hooks/useDeviceInfo'
import { seiteZaehlen } from './lib/seitenzaehler'

// Scroll to top on route change
function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    // Führt das Ziel einen Anker mit sich (etwa /#anfrage), gilt der statt des
    // Seitenanfangs. React Router springt von sich aus nicht zu Ankern, und
    // das Zurücksetzen hier machte es vollends zunichte: Ein Link aufs
    // Anfrageformular landete am Seitenanfang. Zwei Anläufe, weil das Ziel
    // erst existiert, wenn die neue Seite gezeichnet ist.
    if (hash) {
      const springen = () => {
        const ziel = document.querySelector(hash)
        if (!ziel) return false
        ziel.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return true
      }
      if (springen()) return
      const t = setTimeout(springen, 120)
      return () => clearTimeout(t)
    }

    // Reset document scroll (mobile web)
    window.scrollTo(0, 0)
    // Reset all internal scroll containers (native + desktop fixed layouts)
    const resetContainers = () =>
      document.querySelectorAll('.overflow-y-auto:not([data-keep-scroll])').forEach(el => { el.scrollTop = 0 })
    resetContainers()
    // Also reset after React has rendered the new route content
    requestAnimationFrame(resetContainers)
  }, [pathname, hash])
  return null
}

/**
 * Der Seitenzähler.
 *
 * Er hängt am Pfad und nicht an der Suche oder am Anker: Dieselbe Seite mit
 * `?ref=` eines Vermittlers ist derselbe Aufruf, und ein Sprung zu einem
 * Anker ist gar keiner. Was gezählt werden darf, entscheidet der Server
 * (siehe routes/auswertung.js) — hier steht nur, wann gemeldet wird.
 */
function Seitenzaehler() {
  const { pathname } = useLocation()
  useEffect(() => { seiteZaehlen(pathname) }, [pathname])
  return null
}

// Page transition wrapper, re-triggers fade-in animation on route change
function PageTransition({ children }) {
  const { pathname } = useLocation()
  const [key, setKey] = useState(pathname)
  useEffect(() => { setKey(pathname) }, [pathname])
  return <div key={key} className="page-transition">{children}</div>
}

// Eager: needed immediately on first paint
import Login from './screens/Login'
import Registration from './screens/Registration'
import NotFound from './screens/NotFound'

// Jede Seite wird erst beim Betreten geladen. `spaet` legt um jeden dieser
// Ladevorgänge die Wiederholung aus lib/nachladen: Ein verlorener Abruf
// kostet damit einen zweiten Versuch statt der ganzen Seite.
const spaet = (laden) => lazy(nachladen(laden))

// Lazy import factories, used both by spaet() and prefetchRoute()
const lazyImports = {
  '/collection': () => import('./screens/ShoeCollection'),
  '/customize':  () => import('./screens/Customize'),
  '/affiliate': () => import('./screens/AffiliatePortal'),
  '/profile':    () => import('./screens/Profile'),
  '/scan':       () => import('./screens/FootScan'),
  '/health':     () => import('./screens/HealthInfo'),
  '/settings':   () => import('./screens/Settings'),
  '/wishlist':   () => import('./screens/Wishlist'),
  '/orders':     () => import('./screens/Orders'),
  '/checkout':    () => import('./screens/Checkout'),
  '/accessories': () => import('./screens/Accessories'),
  '/help':       () => import('./screens/HelpSupport'),
  '/feedback':   () => import('./screens/Feedback'),
  '/legal':      () => import('./screens/LegalDoc'),
  '/my-scans':   () => import('./screens/MyScans'),
  '/ruecksendungen': () => import('./screens/Ruecksendungen'),
  '/welcome':    () => import('./screens/Welcome'),
  '/entdecken':  () => import('./screens/Entdecken'),
  '/':              () => import('./screens/Startseite'),
  // Dieselbe Seite, zweite Adresse zum Ausprobieren. Zwei Einträge auf
  // dasselbe Modul sind gewollt: So lädt das Vorausladen für beide Wege,
  // und der Bündler legt trotzdem nur ein Stück an.
  '/test-homepage': () => import('./screens/Startseite'),
  '/konto-wiederherstellen': () => import('./screens/KontoWiederherstellen'),
  '/passwort-neu': () => import('./screens/PasswortNeu'),
}

// Prefetch a route's chunk on hover/touch, safe to call multiple times
//
// Das Vorausladen ist eine Bequemlichkeit und darf niemals mehr sein. Bisher
// blieb sein Fehlschlag unbehandelt: Am unteren Rand löst schon das Berühren
// eines Knopfes (`onTouchStart`) einen Ladevorgang aus — brach der auf einer
// wackligen Mobilverbindung ab, sah die globale Fehlerbehandlung einen
// Chunk-Fehler und lud die ganze Seite neu. Dreimal in einer halben Minute,
// und der Besucher stand vor „Seite kann nicht geladen werden", ohne je
// etwas angetippt zu haben, das nicht geht.
//
// Deshalb: Fehlschlag schlucken und die Adresse wieder freigeben, damit ein
// späterer echter Aufruf es erneut versuchen darf.
const prefetched = new Set()
export function prefetchRoute(path) {
  if (prefetched.has(path) || !lazyImports[path]) return
  prefetched.add(path)
  Promise.resolve(lazyImports[path]()).catch(() => prefetched.delete(path))
}

// Lazy: loaded on demand per route
const ShoeCollection    = spaet(lazyImports['/collection'])
const Customize         = spaet(lazyImports['/customize'])
const AffiliatePortal   = spaet(lazyImports['/affiliate'])
const Profile           = spaet(lazyImports['/profile'])
const FootScan          = spaet(lazyImports['/scan'])
const HealthInfo        = spaet(lazyImports['/health'])
const Settings          = spaet(lazyImports['/settings'])
const Wishlist          = spaet(lazyImports['/wishlist'])
const Orders            = spaet(lazyImports['/orders'])
const Checkout          = spaet(lazyImports['/checkout'])
const KontoWiederherstellen = spaet(lazyImports['/konto-wiederherstellen'])
const PasswortNeu       = spaet(lazyImports['/passwort-neu'])
const Accessories       = spaet(lazyImports['/accessories'])
const HelpSupport       = spaet(lazyImports['/help'])
const Feedback          = spaet(lazyImports['/feedback'])
const LegalDoc          = spaet(lazyImports['/legal'])
const MyScans           = spaet(lazyImports['/my-scans'])
const Ruecksendungen    = spaet(lazyImports['/ruecksendungen'])
const Welcome           = spaet(lazyImports['/welcome'])
const Entdecken         = spaet(lazyImports['/entdecken'])
const Startseite        = spaet(lazyImports['/'])
const NewsletterBestaetigung = spaet(() => import('./screens/NewsletterBestaetigung'))

// CMS
const CMSLayout            = spaet(() => import('./screens/cms/CMSLayout'))
const MobileAdmin          = spaet(() => import('./screens/admin/MobileAdmin'))
const CMSDashboard         = spaet(() => import('./screens/cms/CMSDashboard'))
const ShoeEditor           = spaet(() => import('./screens/cms/ShoeEditor'))
const UsersPanel           = spaet(() => import('./screens/cms/UsersPanel'))
const ScansPanel           = spaet(() => import('./screens/cms/ScansPanel'))
const FAQEditor            = spaet(() => import('./screens/cms/FAQEditor'))
const LegalEditor          = spaet(() => import('./screens/cms/LegalEditor'))
const OrdersPanel          = spaet(() => import('./screens/cms/OrdersPanel'))
const ZahlungsPanel        = spaet(() => import('./screens/cms/ZahlungsPanel'))
const RechnungsAngaben     = spaet(() => import('./screens/cms/RechnungsAngaben'))
const AuswertungPanel      = spaet(() => import('./screens/cms/AuswertungPanel'))
const OwnersLinkPanel      = spaet(() => import('./screens/cms/OwnersLinkPanel'))
const WerbemittelPanel     = spaet(() => import('./screens/cms/WerbemittelPanel'))
const MFASetup             = spaet(() => import('./screens/cms/MFASetup'))
const BankSettings         = spaet(() => import('./screens/cms/BankSettings'))
const EmailSettings        = spaet(() => import('./screens/cms/EmailSettings'))
const EmailTemplatesPanel  = spaet(() => import('./screens/cms/EmailTemplatesPanel'))
const LastSizeChartEditor  = spaet(() => import('./screens/cms/LastSizeChartEditor'))
const ProductConfigEditor  = spaet(() => import('./screens/cms/ProductConfigEditor'))
const LoyaltyEditor        = spaet(() => import('./screens/cms/LoyaltyEditor'))
const FeedbackPanel        = spaet(() => import('./screens/cms/FeedbackPanel'))
const AccessoriesPanel     = spaet(() => import('./screens/cms/AccessoriesPanel'))
const ShippingPanel        = spaet(() => import('./screens/cms/ShippingPanel'))
const CouponsPanel         = spaet(() => import('./screens/cms/CouponsPanel'))
const FooterEditor         = spaet(() => import('./screens/cms/FooterEditor'))
const ProductTextsEditor   = spaet(() => import('./screens/cms/ProductTextsEditor'))
const MediaLibrary         = spaet(() => import('./screens/cms/MediaLibrary'))
const WebsiteImagesPanel   = spaet(() => import('./screens/cms/WebsiteImagesPanel'))
const OptionsEditor        = spaet(() => import('./screens/cms/OptionsEditor'))
const ConfiguratorMatrix   = spaet(() => import('./screens/cms/ConfiguratorMatrix'))
const CtaBannerPanel       = spaet(() => import('./screens/cms/CtaBannerPanel'))
const KontaktPanel         = spaet(() => import('./screens/cms/KontaktPanel'))
const NachrichtenPanel     = spaet(() => import('./screens/cms/NachrichtenPanel'))
const RegisterPromotion    = spaet(() => import('./screens/RegisterPromotion'))
const CorporateGifting     = spaet(() => import('./screens/CorporateGifting'))
const CorporateOverview    = spaet(() => import('./screens/business/CorporateOverview'))
const RegisterBusiness     = spaet(() => import('./screens/RegisterBusiness'))
const RegisterAffiliate    = spaet(() => import('./screens/RegisterAffiliate'))
const AffiliateLanding     = spaet(() => import('./screens/AffiliateLanding'))
const AffiliateOverview    = spaet(() => import('./screens/AffiliateOverview'))
const BusinessDashboard    = spaet(() => import('./screens/business/BusinessDashboard'))
const BusinessProfile      = spaet(() => import('./screens/business/BusinessProfile'))
const BusinessCampaigns    = spaet(() => import('./screens/business/BusinessCampaigns'))
const CampaignDashboard    = spaet(() => import('./screens/business/CampaignDashboard'))
const CampaignJoin         = spaet(() => import('./screens/business/CampaignJoin'))
const VerifyEmail          = spaet(() => import('./screens/VerifyEmail'))
const BusinessPanel        = spaet(() => import('./screens/cms/BusinessPanel'))
const AffiliatesPanel      = spaet(() => import('./screens/cms/AffiliatesPanel'))
const AnfragenPanel        = spaet(() => import('./screens/cms/AnfragenPanel'))
const RuecksendungenPanel  = spaet(() => import('./screens/cms/RuecksendungenPanel'))

// Only show spinner after 300ms to avoid flicker on fast connections
function DelayedSpinner() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300)
    return () => clearTimeout(t)
  }, [])
  if (!show) return null
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin-custom" />
    </div>
  )
}

// Routes where the global bottom nav should NOT appear
const NO_NAV_PATHS = ['/login', '/register', '/konto-wiederherstellen', '/passwort-neu', '/welcome', '/entdecken', '/scan', '/customize', '/register-business', '/affiliate-konto', '/vermittler-konto', '/business/dashboard', '/business/profile', '/business/campaigns', '/verify-email', '/verwaltung', '/affiliate', '/vermittler']
// Pfade mit variablem Ende: hier zählt der Anfang, nicht die genaue Adresse.
const NO_NAV_PREFIXES = ['/schuhe/']
const hidesNav = (path) =>
  NO_NAV_PATHS.includes(path) || NO_NAV_PREFIXES.some(p => path.startsWith(p))

export const isNative = Capacitor.isNativePlatform()

// Detect mobile web (iOS/Android browser, not Capacitor)
export const isMobileWeb = !isNative && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

// Domains: business.artisansole.com zeigt den Corporate-Gifting-Bereich,
// die Hauptdomain (artisansole.com) leitet /business dorthin um.
const HOSTNAME = typeof window !== 'undefined' ? window.location.hostname : ''
export const isBusiness = !isNative && /^business\./i.test(HOSTNAME)
// affiliate.artisansole.com — eigener Eingang für Affiliate, dieselbe Idee wie
// bei den Firmenkonten: Wer sich hier anmeldet, landet in seinem Bereich und
// nicht im Laden. Der Werbelink führt dagegen bewusst auf die Hauptdomain, denn
// dort kauft der geworbene Kunde.
export const isAffiliateHost = !isNative && /^affiliate\./i.test(HOSTNAME)
const isProdApex = !isNative && /^(www\.)?artisansole\.com$/i.test(HOSTNAME)
const BUSINESS_URL = 'https://business.artisansole.com/'
const AFFILIATE_URL = 'https://affiliate.artisansole.com/'


// Externe Weiterleitung (zur Subdomain)
function ExternalRedirect({ to }) {
  useEffect(() => { window.location.replace(to) }, [to])
  return null
}

/**
 * Weiterleitung einer alten Adresse auf ihre neue — samt Anhängseln.
 *
 * Aus „Affiliate" wurde „Affiliate", und damit auch aus /affiliate-konto
 * das /affiliate-konto. Die alte Adresse darf trotzdem nicht verschwinden:
 * Sie steckt in bereits verschickten Einladungen, und dort hängt der Token
 * dran. Ein schlichtes <Navigate to="/affiliate-konto"> würde die Suchanfrage
 * abschneiden — die Einladung führte dann auf ein Formular ohne Token, das
 * niemanden mehr anmelden kann. Deshalb wandern search und hash mit.
 */
function PfadUmzug({ nach }) {
  const { search, hash } = useLocation()
  return <Navigate to={`${nach}${search}${hash}`} replace />
}

// Add class to <html> so CSS can differentiate
if (isNative) document.documentElement.classList.add('native')
if (isMobileWeb) document.documentElement.classList.add('mobile-web')

// Track window.innerHeight for browser mode, this is the only value
// that dynamically follows Safari's toolbar resize (shrink on scroll).
function useViewportHeight() {
  const [vh, setVh] = useState(window.innerHeight)
  const update = useCallback(() => setVh(window.innerHeight), [])
  useEffect(() => {
    if (isNative) return
    window.addEventListener('resize', update)
    // visualViewport fires more reliably on iOS Safari toolbar changes
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [update])
  return vh
}

/**
 * Wurzel von affiliate.artisansole.com.
 *
 * Angemeldete Affiliate wollen ihren Stand sehen, alle anderen zuerst wissen,
 * worum es geht. Vorher führte die Adresse ungefragt auf die Anmeldemaske.
 */
function AffiliateStart() {
  const { user, loading } = useAuth()
  if (loading) return null
  return user?.is_affiliate ? <Navigate to="/affiliate" replace /> : <AffiliateLanding />
}

// ── Solange der Laden geschlossen ist (lib/freigaben.js) ─────────────────
// Was auch dann erreichbar bleibt: die Rechtstexte und die Verwaltung.
const IMMER_OFFEN = ['/legal', '/login', '/cms', '/verwaltung', '/passwort-neu', '/konto-wiederherstellen']
const VORSCHAU_SPEICHER = 'as_vorschau'

/**
 * Darf dieses Gerät den geschlossenen Laden sehen? `?vorschau=atelier`
 * merkt es sich im Browser, `?vorschau=aus` vergisst es wieder.
 */
function vorschauErlaubt() {
  try {
    const wert = new URLSearchParams(window.location.search).get('vorschau')
    if (wert === VORSCHAU_SCHLUESSEL) localStorage.setItem(VORSCHAU_SPEICHER, '1')
    if (wert === 'aus') localStorage.removeItem(VORSCHAU_SPEICHER)
    return localStorage.getItem(VORSCHAU_SPEICHER) === '1'
  } catch {
    return false
  }
}

/**
 * Kopf für die Seiten, die bei geschlossenem Laden erreichbar bleiben
 * (Rechtstexte, Anmeldung): die Marke als Weg zurück und der Titel der
 * Seite. Kein Menü, das in den Laden führt.
 */
function SchlichterKopf() {
  const titel = useSeitentitelStore(s => s.titel)
  return (
    <header className="haus border-b border-black/[0.07]" style={{ background: '#FFFFFF' }}>
      <div className="h-14 flex items-center justify-center">
        <Link to="/" className="text-[15px] tracking-[0.42em] pl-[0.42em] font-light uppercase text-black no-underline">
          Artisan Sole
        </Link>
      </div>
      {titel && (
        <h1 className="satz-titel text-[24px] lg:text-[30px] text-black px-5 lg:px-16 pt-6 pb-2 max-w-3xl">{titel}</h1>
      )}
    </header>
  )
}

function AppRoutes() {
  const location = useLocation()
  // Nimmt `?ref=` auf jeder Seite auf, nicht nur auf der Startseite — seit
  // Vermittler fertige Links auf einzelne Modelle bekommen, kommt der
  // Besucher woanders an. Rendert nichts, siehe unten im Baum.
  const { user } = useAuth()
  const { initStore, affiliatePruefen, ownerPruefen } = useStore()
  const device = useDeviceInfo()
  const isCMS = location.pathname.startsWith('/cms')
  // Laden geschlossen (lib/freigaben.js)? Dann gibt es auch auf den Seiten,
  // die erreichbar bleiben (Rechtstexte, Anmeldung), keine Navigation in den
  // Laden, keinen Verkaufsstreifen und keinen Newsletter.
  const [vorschau] = useState(vorschauErlaubt)
  const verwaltung = user?.role === 'admin' || user?.role === 'curator'
  const ladenZu = !LADEN_OFFEN && !isNative && !vorschau && !verwaltung
  // Corporate-Onepager bringt eine eigene Kopfzeile mit, globale Shop-Nav ausblenden.
  const isCorporateLanding = location.pathname === '/business' || (isBusiness && location.pathname === '/')
  // Eigenständige Vollbild-Seiten (Firmenbereich, Kampagnen-Beitritt) ohne Shop-Nav.
  const isStandalone = location.pathname.startsWith('/business/') || location.pathname.startsWith('/c/')
  const showNav = !ladenZu && !isCMS && !isCorporateLanding && !isStandalone && !hidesNav(location.pathname)

  // Der Vermittlerstreifen folgt NICHT der Navigation.
  //
  // Der Konfigurator blendet die Navigation aus, damit nichts vom Schuh
  // ablenkt — dort steht aber der Preis, den die Empfehlung verändert. Wäre
  // der Streifen an showNav gebunden, verschwände er genau an der Stelle, an
  // der er etwas erklärt: Der Kunde sähe einen reduzierten Preis ohne Grund.
  //
  // Ausgenommen bleiben die Bereiche, in denen ein Werbestreifen nichts zu
  // suchen hat: Verwaltung, Firmenseiten und der Affiliate-Bereich selbst.
  const istLaden = !ladenZu && !isCMS && !isCorporateLanding && !isStandalone
    && !location.pathname.startsWith('/affiliate') && !location.pathname.startsWith('/vermittler')
  const zeigeVermittler = istLaden && (
    showNav || location.pathname.startsWith('/customize') || location.pathname.startsWith('/schuhe')
  )
  const FOOTER_PATHS = ['/collection', '/accessories', '/business']
  const showFooter = showNav && FOOTER_PATHS.includes(location.pathname)
  const viewportHeight = useViewportHeight()

  // Configure native status bar for edge-to-edge rendering
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/status-bar').then(({ StatusBar, Style }) => {
        StatusBar.setOverlaysWebView({ overlay: true })
        StatusBar.setStyle({ style: Style.Dark })
      })
    }
  }, [])

  // Load store data from DB, public catalog runs always (Window Shopping),
  // user-bound endpoints (favorites, orders, scans, cart) gracefully fall back
  // to empty arrays for guests.
  useEffect(() => {
    initStore()
    // Werbecode aus ?ref= aufnehmen und prüfen. Muss bei jedem Start laufen,
    // nicht nur bei Anmeldung: Der Link führt Gäste in den Laden.
    affiliatePruefen()
    // Dasselbe für den Bestelllink des Inhabers aus ?owner=. Er wird
    // angeklickt, bevor sich jemand anmeldet, und muss die Preise deshalb
    // auch für einen Gast schon bestimmen.
    ownerPruefen()
  }, [user])

  // Geschlossen: Jeder sieht „Coming soon", bis auf die Ausnahmen oben,
  // angemeldete Verwaltungsrollen und Geräte mit Vorschau. In der App
  // (Capacitor) bleibt alles, wie es ist.
  const geschlossen = ladenZu
    && !IMMER_OFFEN.some(p => location.pathname === p || location.pathname.startsWith(p + '/'))
  if (geschlossen) return <BaldDa />

  if (isCMS) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: isNative ? '100dvh' : viewportHeight, zIndex: 50, overflow: 'hidden', boxSizing: 'border-box', ...(isNative && { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }) }}>
        {/* CMS nur auf iPad / Desktop (>= 768px) */}
        <div className="flex md:hidden items-center justify-center h-full bg-white px-8">
          <div className="text-center">
            <p className="text-[16px] font-semibold text-black mb-2">CMS Studio</p>
            <p className="text-[13px] text-black/50 font-light leading-relaxed mb-5">
              Der volle Bereich braucht iPad oder Rechner. Für unterwegs gibt es
              die schlanke Verwaltung: Bestellungen, Versand, Gutscheine und
              Affiliate.
            </p>
            <a href="/verwaltung"
               className="inline-flex items-center justify-center h-12 px-7 bg-black text-white text-[12px] tracking-[0.18em] uppercase no-underline">
              Zur Verwaltung
            </a>
            <p className="text-[11px] text-black/30 font-light mt-5">Erkannt: {device.label}</p>
          </div>
        </div>
        <div className="hidden md:block h-full">
        <Suspense fallback={<DelayedSpinner />}>
          <RefErfassung />
          <Routes>
            <Route path="/cms" element={<CMSRoute><CMSLayout /></CMSRoute>}>
              <Route index        element={<CMSDashboard />} />
              <Route path="shoes"    element={<ShoeEditor />} />
              <Route path="users"    element={<AdminRoute><UsersPanel /></AdminRoute>} />
              <Route path="business" element={<BusinessPanel />} />
              <Route path="affiliate" element={<AffiliatesPanel />} />
              {/* Kein Affiliate, sondern der Verkaufsweg des Inhabers, und
                  deshalb auch keine Unterseite von /cms/affiliate. */}
              <Route path="owners-link" element={<AdminRoute><OwnersLinkPanel /></AdminRoute>} />
              <Route path="affiliate" element={<Navigate to="/cms/affiliate" replace />} />
              {/* Anfragen leben jetzt unter Nachrichten — die Adresse bleibt
                  als Weiterleitung, sie steht in Lesezeichen. */}
              <Route path="anfragen" element={<Navigate to="/cms/nachrichten" replace />} />
              <Route path="nachrichten" element={<NachrichtenPanel />} />
              <Route path="ruecksendungen" element={<RuecksendungenPanel />} />
              <Route path="scans"    element={<ScansPanel />} />
              <Route path="loyalty"  element={<LoyaltyEditor />} />
              <Route path="cta-banner" element={<CtaBannerPanel />} />
              <Route path="kontakt" element={<KontaktPanel />} />
              <Route path="orders"   element={<OrdersPanel />} />
              <Route path="zahlungen" element={<AdminRoute><ZahlungsPanel /></AdminRoute>} />
              <Route path="auswertung" element={<AuswertungPanel />} />
              <Route path="werbemittel" element={<WerbemittelPanel />} />
              <Route path="faq"      element={<FAQEditor />} />
              <Route path="legal"    element={<LegalEditor />} />
              <Route path="mfa"      element={<AdminRoute><MFASetup /></AdminRoute>} />
              <Route path="bank"     element={<AdminRoute><BankSettings /></AdminRoute>} />
              <Route path="rechnungsangaben" element={<AdminRoute><RechnungsAngaben /></AdminRoute>} />
              <Route path="email"    element={<AdminRoute><EmailSettings /></AdminRoute>} />
              <Route path="email-templates" element={<EmailTemplatesPanel />} />
              <Route path="leisten"       element={<LastSizeChartEditor />} />
              <Route path="product-config" element={<ProductConfigEditor />} />
              <Route path="feedback" element={<FeedbackPanel />} />
              <Route path="accessories" element={<AccessoriesPanel />} />
              <Route path="shipping" element={<AdminRoute><ShippingPanel /></AdminRoute>} />
              <Route path="coupons"  element={<AdminRoute><CouponsPanel /></AdminRoute>} />
              <Route path="footer" element={<FooterEditor />} />
              <Route path="product-texts" element={<ProductTextsEditor />} />
              <Route path="media" element={<MediaLibrary />} />
              <Route path="website-images" element={<WebsiteImagesPanel />} />
              <Route path="options"        element={<OptionsEditor />} />
              <Route path="matrix"         element={<ConfiguratorMatrix />} />
            </Route>
          </Routes>
        </Suspense>
        </div>
      </div>
    )
  }

  // ── Native: fixed container with internal scroll (Capacitor) ──
  if (isNative) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100dvh', display: 'flex', flexDirection: 'column', background: '#FFFFFF', overflow: 'hidden', boxSizing: 'border-box', paddingTop: 'env(safe-area-inset-top)' }}>
        {zeigeVermittler && <VermittlerBanner />}
        {zeigeVermittler && <OwnerBanner />}
        <div className="flex-1 overflow-y-auto overflow-x-hidden relative">
          <Suspense fallback={<DelayedSpinner />}>
            <PageTransition>
            <RefErfassung />
            <Routes>
              <Route path="/"           element={<StartRoute><Startseite /></StartRoute>} />
              <Route path="/login"      element={<Login />} />
              <Route path="/register"   element={<Registration />} />
              <Route path="/register-promotion" element={<RegisterPromotion />} />
              <Route path="/affiliate-konto"    element={<RegisterAffiliate />} />
              <Route path="/affiliate-konto"   element={<PfadUmzug nach="/affiliate-konto" />} />
              {/* Public, Window Shopping ohne Login */}
              <Route path="/business"   element={<CorporateGifting />} />
              <Route path="/business/uebersicht" element={<CorporateOverview />} />
              <Route path="/collection" element={<ShopRoute><ShoeCollection /></ShopRoute>} />
              {/* Sprechende Produktadresse. /customize?id=… bleibt gültig und
                  schreibt sich auf diese Form um, damit geteilte Links und
                  Lesezeichen weiter funktionieren. */}
              <Route path="/schuhe/:slug" element={<ShopRoute><Customize /></ShopRoute>} />
              <Route path="/affiliate" element={<ProtectedRoute><AffiliatePortal /></ProtectedRoute>} />
              <Route path="/affiliate" element={<PfadUmzug nach="/affiliate" />} />
              <Route path="/ruecksendungen" element={<ProtectedRoute><Ruecksendungen /></ProtectedRoute>} />
              {/* Verwaltung fürs Telefon. Bewusst außerhalb des /cms-Zweigs:
                  Der blendet sich unter 768 px vollständig aus und zeigt nur
                  den Hinweis „nur auf iPad und Desktop" — genau der Fall, für
                  den diese Oberfläche gebaut ist. */}
              <Route path="/verwaltung" element={<CMSRoute><MobileAdmin /></CMSRoute>} />
              <Route path="/customize"  element={<ShopRoute><Customize /></ShopRoute>} />
              <Route path="/welcome"    element={<Welcome />} />
              <Route path="/entdecken"  element={<Entdecken />} />
              {/* Startseite zur Ansicht. `/` leitet weiter auf die Kollektion;
                  diese Fassung zeigt, wie eine eigene Startseite aussähe.
                  Sie steht auf noindex und in der robots.txt unter Disallow,
                  damit sie der echten Startseite keine Suchbegriffe streitig
                  macht. Siehe Kopf von TestHomepage.jsx. */}
              <Route path="/test-homepage" element={<ShopRoute><Startseite /></ShopRoute>} />
              {/* Entdecken/Wissen sind entfallen — alte Adressen führen zur Kollektion. */}
              <Route path="/explore"    element={<Navigate to="/collection" replace />} />
              <Route path="/accessories" element={<ShopRoute><Accessories /></ShopRoute>} />
              <Route path="/help"        element={<HelpSupport />} />
              <Route path="/legal/:type" element={<LegalDoc />} />
              <Route path="/newsletter/bestaetigen" element={<NewsletterBestaetigung />} />
              <Route path="/newsletter/abmelden"    element={<NewsletterBestaetigung />} />
              <Route path="/learn"      element={<Navigate to="/collection" replace />} />

              {/* Geschützt, Bestellung & persönliche Daten */}
              <Route path="/profile"    element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/scan"       element={<ProtectedRoute><FootScan /></ProtectedRoute>} />
              <Route path="/health"     element={<ProtectedRoute><HealthInfo /></ProtectedRoute>} />
              <Route path="/settings"    element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/wishlist"    element={<ShopRoute><ProtectedRoute><Wishlist /></ProtectedRoute></ShopRoute>} />
              <Route path="/orders"      element={<ProtectedRoute><Orders /></ProtectedRoute>} />
              <Route path="/checkout"    element={<ShopRoute><Checkout /></ShopRoute>} />
              <Route path="/konto-wiederherstellen" element={<KontoWiederherstellen />} />
              <Route path="/passwort-neu" element={<PasswortNeu />} />
              <Route path="/feedback"    element={<ProtectedRoute><Feedback /></ProtectedRoute>} />
              <Route path="/my-scans"    element={<ProtectedRoute><MyScans /></ProtectedRoute>} />

              <Route path="*"            element={<NotFound />} />
            </Routes>
            </PageTransition>
          </Suspense>
        </div>
        {showNav && <BottomNav />}
      </div>
    )
  }

  const routes = (
    <>
    <RefErfassung />
    <Routes>
      {/* Die Wurzel trägt jetzt die Startseite statt einer Weiterleitung ins
          Regal. Die beiden Sonderfälle bleiben: Auf einer Vermittler-Domäne
          steht deren eigene Startseite, und ein Firmenkonto landet in seinem
          Bereich — beide suchen nichts, was diese Seite erklärt. */}
      <Route path="/" element={
        isAffiliateHost
          ? <AffiliateStart />
          : <ShopRoute>{isBusiness ? <CorporateGifting /> : <Startseite />}</ShopRoute>
      } />
      {/* Verwaltung fürs Telefon. Bewusst außerhalb des /cms-Zweigs: Der
          blendet sich unter 768 px vollständig aus und zeigt nur den Hinweis
          „nur auf iPad und Desktop" — genau der Fall, für den sie gebaut ist. */}
      <Route path="/verwaltung" element={<CMSRoute><MobileAdmin /></CMSRoute>} />
      <Route path="/login"      element={<Login />} />
      <Route path="/register"   element={<Registration />} />
      <Route path="/register-promotion" element={<RegisterPromotion />} />
      <Route path="/register-business"  element={<RegisterBusiness />} />
      <Route path="/affiliate-konto"    element={<RegisterAffiliate />} />
      <Route path="/affiliate-konto"   element={<PfadUmzug nach="/affiliate-konto" />} />
      {/* Firmenkonto-Bereich (business.artisansole.com) */}
      <Route path="/business/dashboard" element={<BusinessRoute><BusinessDashboard /></BusinessRoute>} />
      <Route path="/business/profile"   element={<BusinessRoute><BusinessProfile /></BusinessRoute>} />
      <Route path="/business/campaigns" element={<BusinessRoute><BusinessCampaigns /></BusinessRoute>} />
      <Route path="/business/campaigns/:id" element={<BusinessRoute><CampaignDashboard /></BusinessRoute>} />
      {/* Öffentliche Kampagnen-Beitrittsseite (Mitarbeitende) */}
      <Route path="/c/:slug"            element={<CampaignJoin />} />
      <Route path="/verify-email"       element={<VerifyEmail />} />
      {/* Public, Window Shopping ohne Login */}
      {/* Corporate Gifting lebt auf business.artisansole.com; auf der Hauptdomain
          leitet /business dorthin um (Subdomain = kanonisch). Auf der Subdomain
          selbst ist / die kanonische URL, /business leitet intern dorthin um. */}
      <Route path="/business"   element={isProdApex ? <ExternalRedirect to={BUSINESS_URL} /> : isBusiness ? <Navigate to="/" replace /> : <CorporateGifting />} />
      <Route path="/business/uebersicht" element={isProdApex ? <ExternalRedirect to={`${BUSINESS_URL}uebersicht`} /> : <CorporateOverview />} />
      <Route path="/collection" element={<ShopRoute><ShoeCollection /></ShopRoute>} />
      <Route path="/schuhe/:slug" element={<ShopRoute><Customize /></ShopRoute>} />
      {/* Der Affiliate-Bereich lebt auf affiliate.artisansole.com — dort meldet
          sich ein Affiliate an, dort arbeitet er. Auf der Hauptdomain bleibt
          die Adresse als Weiterleitung bestehen statt zu verschwinden: Sie
          steckt in verschickten Links und Lesezeichen, und ein Verweis ist
          freundlicher als eine Fehlerseite. Dasselbe Muster wie bei /business. */}
      <Route path="/affiliate" element={
        isProdApex ? <ExternalRedirect to={`${AFFILIATE_URL}affiliate`} />
                   : <ProtectedRoute><AffiliatePortal /></ProtectedRoute>
      } />
      <Route path="/affiliate/uebersicht" element={
        isProdApex ? <ExternalRedirect to={`${AFFILIATE_URL}affiliate/uebersicht`} />
                   : <AffiliateOverview />
      } />
      {/* Die früheren Adressen bleiben als Weiterleitung bestehen — sie stehen
          in Lesezeichen und in bereits verschickten Nachrichten. */}
      <Route path="/affiliate" element={<PfadUmzug nach="/affiliate" />} />
      <Route path="/affiliate/uebersicht" element={<PfadUmzug nach="/affiliate/uebersicht" />} />
      <Route path="/ruecksendungen" element={<ProtectedRoute><Ruecksendungen /></ProtectedRoute>} />
      <Route path="/customize"  element={<ShopRoute><Customize /></ShopRoute>} />
      <Route path="/welcome"    element={<Welcome />} />
      <Route path="/entdecken"  element={<Entdecken />} />
      {/* Startseite zur Ansicht — siehe Kopf von TestHomepage.jsx.
          Steht in BEIDEN Routentabellen: die weiter oben gilt für die App
          (Capacitor), diese für den Browser. Wer nur eine ändert, baut eine
          Adresse, die auf dem Telefon führt und am Rechner auf der
          Fehlerseite endet. */}
      <Route path="/test-homepage" element={<ShopRoute><Startseite /></ShopRoute>} />
      <Route path="/explore"    element={<Navigate to="/collection" replace />} />
      <Route path="/accessories" element={<ShopRoute><Accessories /></ShopRoute>} />
      <Route path="/help"        element={<HelpSupport />} />
      <Route path="/legal/:type" element={<LegalDoc />} />
      <Route path="/newsletter/bestaetigen" element={<NewsletterBestaetigung />} />
      <Route path="/newsletter/abmelden"    element={<NewsletterBestaetigung />} />
      <Route path="/learn"      element={<Navigate to="/collection" replace />} />

      {/* Geschützt, Bestellung & persönliche Daten */}
      <Route path="/profile"    element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/scan"       element={<ProtectedRoute><FootScan /></ProtectedRoute>} />
      <Route path="/health"     element={<ProtectedRoute><HealthInfo /></ProtectedRoute>} />
      <Route path="/settings"    element={<ProtectedRoute><Settings /></ProtectedRoute>} />
      <Route path="/wishlist"    element={<ShopRoute><ProtectedRoute><Wishlist /></ProtectedRoute></ShopRoute>} />
      <Route path="/orders"      element={<ProtectedRoute><Orders /></ProtectedRoute>} />
      <Route path="/checkout"    element={<ShopRoute><Checkout /></ShopRoute>} />
      <Route path="/konto-wiederherstellen" element={<KontoWiederherstellen />} />
      <Route path="/passwort-neu" element={<PasswortNeu />} />
      <Route path="/feedback"    element={<ProtectedRoute><Feedback /></ProtectedRoute>} />
      <Route path="/my-scans"    element={<ProtectedRoute><MyScans /></ProtectedRoute>} />
      <Route path="*"            element={<NotFound />} />
    </Routes>
    </>
  )

  // ── Mobile web: TopBar (burger menu), natural document scroll ──
  if (isMobileWeb) {
    return (
      <div style={{ minHeight: '100dvh', background: '#FFFFFF', overflowX: 'clip' }}>
        {zeigeVermittler && <VermittlerBanner />}
        {zeigeVermittler && <OwnerBanner />}
        {istLaden && <StartBanner />}
        {showNav && <TopBar />}
        {ladenZu && location.pathname.startsWith('/legal') && <SchlichterKopf />}
        <Suspense fallback={<DelayedSpinner />}><PageTransition>{routes}</PageTransition></Suspense>
        {showFooter && <Footer />}
        {istLaden && <NewsletterBanner />}
        <CookieHinweis />
      </div>
    )
  }

  // ── Desktop web: fixed container, internal scroll, white bg ──
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: viewportHeight, display: 'flex', flexDirection: 'column', background: '#FFFFFF', overflow: 'hidden', boxSizing: 'border-box' }}>
      {/* Über der Navigation, wie der Streifen bei Apple: Wer über eine
          Empfehlung hier ist, soll es sehen, bevor er den ersten Preis liest. */}
      {zeigeVermittler && <VermittlerBanner />}
        {zeigeVermittler && <OwnerBanner />}
      {istLaden && <StartBanner />}
      {showNav && <TopBar />}
      {ladenZu && location.pathname.startsWith('/legal') && <SchlichterKopf />}
      {/* Seitlich scrollt hier nie etwas: Ragt ein Element über den Rand
          (etwa ein Bild, das von rechts einblendet), ließ sich vorher die
          ganze Seite verschieben. */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden relative">
        <div className="w-full">
          <Suspense fallback={<DelayedSpinner />}><PageTransition>{routes}</PageTransition></Suspense>
          {showFooter && <Footer />}
        </div>
      </div>
      {istLaden && <NewsletterBanner />}
      <CookieHinweis />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Seitenzaehler />
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}
