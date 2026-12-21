import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { usePublicWorkers } from '../hooks/usePublicWorkers'
import LandingHeroCarousel from './LandingHeroCarousel'
import TechnicianCard from './TechnicianCard'
import { FREELANCE_SLIDES } from './landingFreelanceSlides'

const LandingFreelancersTab = () => {
  const { workers, loading, error } = usePublicWorkers()

  const freelanceTechnicians = useMemo(
    () => workers.filter((worker) => worker.is_freelance),
    [workers]
  )

  return (
    <div className="landing-tab-panel">
      <LandingHeroCarousel slides={FREELANCE_SLIDES} compact overlay="freelancers">
        <span className="landing-tab-eyebrow">Freelancers on the platform</span>
        <h1 className="landing-hero-title landing-hero-title--compact">Book an independent provider</h1>
        <p className="landing-hero-lead landing-hero-lead--compact">
          Stylists, beauty artists, nail techs, spa pros, and more. They market their work and take
          bookings through Dopekit. Compare portfolios and open slots, then book.
        </p>
        <div className="landing-hero-actions d-flex justify-content-center gap-2 flex-wrap">
          <Link
            to="/Services/discover#technicians"
            className="btn btn-outline-light btn-sm rounded-pill px-3 landing-btn-secondary"
          >
            All freelancers
          </Link>
          <Link to="/signup" className="btn btn-outline-light btn-sm rounded-pill px-3 landing-btn-secondary">
            Join as a freelancer
          </Link>
        </div>
      </LandingHeroCarousel>

      <div className="landing-tab-scroll available-workers landing-tab-freelancers">
        <div className="landing-tab-scroll-header text-center">
          <h2 className="landing-tab-scroll-title">Freelancers taking bookings</h2>
          <p className="landing-tab-scroll-sub">
            They set their own services and schedule on Dopekit, and they come to you.
          </p>
        </div>
        {loading && <p className="available-workers-status text-center">Loading team...</p>}
        {error && (
          <p className="available-workers-status available-workers-status--error text-center">{error}</p>
        )}
        {!loading && !error && freelanceTechnicians.length === 0 && (
          <p className="available-workers-status text-center">
            Freelance technicians will appear here once profiles are live.
          </p>
        )}
        {!loading && !error && freelanceTechnicians.length > 0 && (
          <div className="available-workers-grid">
            {freelanceTechnicians.map((worker) => (
              <TechnicianCard key={worker.id} worker={worker} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default LandingFreelancersTab
