import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import AvailableSalons from './AvailableSalons'
import BrandLogo from './BrandLogo'
import DeferredMount from './DeferredMount'
import LandingHeroCarousel from './LandingHeroCarousel'
import LandingLocalTrust from './LandingLocalTrust'
import LazyBookservice from './LazyBookservice'
import { BOOK_SLIDES } from './landingBookSlides'

const NearbyMapPanel = lazy(() => import('./LandingNearbyMap'))
const TechniciansPanel = lazy(() => import('./LandingTechniciansSection'))

const scrollToDiscovery = (event) => {
  event.preventDefault()
  document.getElementById('book-discovery')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const LandingBookTab = () => (
  <>
    <LandingHeroCarousel slides={BOOK_SLIDES}>
      <div className="landing-hero-badge mb-3">
        <BrandLogo size="lg" variant="hero" />
      </div>
      <p className="landing-hero-kicker">Salon booking platform</p>
      <h1 className="landing-hero-title">
        Book a salon, or a freelancer who comes to you
      </h1>
      <h2 className="landing-hero-subtitle">
        Dopekit connects clients with salons and independent providers — hair, beauty, nails, spa, and more
      </h2>
      <p className="landing-hero-lead">
        Compare portfolios, ratings, and open slots. Any salon or freelancer can list their services,
        market their work, and run their own schedule.
      </p>
      <ul className="landing-hero-pills">
        <li><i className="fa-solid fa-store" aria-hidden="true" /> Salons</li>
        <li><i className="fa-solid fa-user-group" aria-hidden="true" /> Freelancers</li>
        <li><i className="fa-solid fa-scissors" aria-hidden="true" /> Hair, beauty, nails &amp; spa</li>
      </ul>
      <div className="landing-hero-audiences">
        <article className="landing-hero-audience">
          <span className="landing-hero-audience__label">For clients</span>
          <p>Find a salon or a mobile provider and book the service you want.</p>
        </article>
        <article className="landing-hero-audience">
          <span className="landing-hero-audience__label">For salons &amp; freelancers</span>
          <p>List your services, get discovered, and fill your calendar.</p>
        </article>
      </div>
      <div className="landing-hero-actions d-flex justify-content-center gap-2 flex-wrap">
        <a
          href="#book-discovery"
          className="btn btn-outline-light btn-sm rounded-pill px-3 landing-btn-secondary"
          onClick={scrollToDiscovery}
        >
          Browse nearby
        </a>
        <Link to="/signup" className="btn btn-outline-light btn-sm rounded-pill px-3 landing-btn-secondary">
          Join as a pro
        </Link>
        <LazyBookservice />
      </div>
    </LandingHeroCarousel>

    <div id="book-discovery" className="landing-book-discovery">
      <DeferredMount
        delay={400}
        fallback={<div className="landing-nearby-map-placeholder">Map loads after the page is ready…</div>}
      >
        <Suspense fallback={<div className="landing-nearby-map-placeholder">Loading map…</div>}>
          <NearbyMapPanel />
        </Suspense>
      </DeferredMount>
      <div className="landing-book-discovery-salons">
        <AvailableSalons />
      </div>
      <DeferredMount delay={200} fallback={null}>
        <Suspense fallback={null}>
          <TechniciansPanel />
        </Suspense>
      </DeferredMount>
      <LandingLocalTrust />
    </div>
  </>
)

export default LandingBookTab
