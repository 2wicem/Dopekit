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
    title: 'Manicure, pedicure & gel nails | Dopekit Kikuyu',
    description:
      'See each Dopekit salon’s latest work, ratings, and location, then book manicure, pedicure, gel, tips and acrylics.',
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
            Perfect nails for every event &amp; occasion
          </h1>
          <h2 className="h6 h-md-5 services-intro-sub mb-4">
            Each salon’s latest work, rating, and how to reach them. Open a salon for its price menu.
          </h2>

          {loading && <p className="services-intro-sub mb-0">Loading salons…</p>}
          {error && <p className="services-intro-sub mb-0">{error}</p>}
          {!loading && !error && salons.length === 0 && (
            <p className="services-intro-sub mb-0">
              Salon portfolios will show here once a branch is published.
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
            <span className="services-cards-eyebrow">Full collection</span>
            <h2 className="services-cards-heading">Our services</h2>
            <p className="services-cards-sub">
              Every look below is bookable — choose your service and lock in a 2-hour slot.
            </p>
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
