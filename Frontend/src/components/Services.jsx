import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AvailableWorkers from './AvailableWorkers'
import Bookservice from './Bookservice'
import SalonShowcase from './SalonShowcase'
import { usePublicSalons } from '../hooks/usePublicSalons'
import { usePageSeo } from '../hooks/usePageSeo'
import { serviceCards } from './servicesData'
import './css/Services.css'

const formatPrice = (amount) => `KSh ${amount.toLocaleString()}`

const Services = () => {
  usePageSeo({
    title: 'Book salon services | Dopekit',
    description:
      'Browse services listed by salons and freelancers on Dopekit — hair, beauty, nails, spa, and more — then book a time.',
  })
  const { salons, loading, error } = usePublicSalons()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (location.hash === '#technicians' || location.hash === '#salons') {
      navigate(`/Services/discover${location.hash}`, { replace: true })
    }
  }, [location.hash, navigate])

  return (
    <div className="services-page">
      <section className="section-band section-band--alt">
        <div className="services-intro mx-2 mx-md-4 p-3 p-md-4 rounded-3">
          <h1 className="h4 h-md-3 mb-2 services-page-title">
            Services from salons on Dopekit
          </h1>
          <h2 className="h6 h-md-5 services-intro-sub mb-4">
            Each salon shows its own work, rating, and menu — hair, beauty, nails, spa, or whatever they offer. Open one to book.
          </h2>

          {loading && <p className="services-intro-sub mb-0">Loading salons…</p>}
          {error && <p className="services-intro-sub mb-0">{error}</p>}
          {!loading && !error && salons.length === 0 && (
            <p className="services-intro-sub mb-0">
              Salon portfolios show here once a salon publishes its profile.
            </p>
          )}

          {!loading && !error && salons.length > 0 && (
            <div className="salon-showcase-list">
              {salons.map((salon) => (
                <SalonShowcase key={salon.id} salon={salon} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section-band section-band--base">
        <div className="container-fluid px-2 px-md-4">
          <AvailableWorkers />
        </div>
      </section>

      <section className="section-band section-band--base">
        <div className="container-fluid px-2 px-md-4 services-cards-section">
          <div className="services-cards-header text-center">
            <span className="services-cards-eyebrow">What you can book</span>
            <h2 className="services-cards-heading">Services you can book</h2>
            <p className="services-cards-sub">
              Menus differ by salon. These are services providers list today. Pick one, then book
              with the salon or freelancer you choose.
            </p>
            <ul className="services-category-pills" aria-label="Kinds of services on Dopekit">
              <li>Hair</li>
              <li>Braids</li>
              <li>Barbering</li>
              <li>Makeup</li>
              <li>Lashes</li>
              <li>Skin</li>
              <li>Spa</li>
              <li>Nails</li>
            </ul>
          </div>

          <div className="row g-3 g-md-4 justify-content-center services-cards-row">
            {serviceCards.map(({ id, title, serviceName, price, image, alt, description }, index) => (
              <div key={id} className="col-6 col-md-4 col-lg-3">
                <article
                  className="card custom-card h-100"
                  style={{ animationDelay: `${index * 0.06}s` }}
                >
                  <div className="service-card-img-wrap">
                    <img src={image} className="card-img-top service-card-img" alt={alt} />
                    {price != null && (
                      <span className="service-card-price-badge">{formatPrice(price)}</span>
                    )}
                  </div>
                  <div className="card-body text-center service-card-body">
                    <h3 className="card-title service-card-title">{title}</h3>
                    <p className="card-text card-text-muted service-card-desc">{description}</p>
                    <Bookservice serviceName={serviceName} variant="card" />
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default Services
