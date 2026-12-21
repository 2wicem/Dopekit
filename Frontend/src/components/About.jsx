import { Link } from 'react-router-dom'
import { useContactInfo } from '../hooks/useContactInfo'
import { usePageSeo } from '../hooks/usePageSeo'
import LandingLocalTrust from './LandingLocalTrust'
import './css/About.css'

const highlights = [
  {
    id: 'choice',
    icon: 'fa-solid fa-store',
    title: 'More choice',
    text: 'Explore participating salons and independent nail technicians, then choose the provider, service and setting that work for you.',
  },
  {
    id: 'reliability',
    icon: 'fa-solid fa-shield-heart',
    title: 'Clear bookings',
    text: 'Review provider profiles, service details and available appointment times before you book.',
  },
  {
    id: 'discovery',
    icon: 'fa-solid fa-location-dot',
    title: 'Local discovery',
    text: 'Find salon-based or mobile nail services across supported areas in Kiambu and Nairobi.',
  },
]

const AboutPage = () => {
  usePageSeo({
    title: 'About Dopekit | Salon and technician marketplace',
    description:
      'Dopekit connects customers with local salons and independent nail technicians for convenient service discovery and booking.',
  })
  const { contactInfo, hasContactDetails } = useContactInfo()

  return (
    <section className="section-band section-band--alt about-page">
      <div className="container page-section about-section">
        <header className="about-header text-center">
          <span className="about-eyebrow">About the marketplace</span>
          <h1 className="about-title">About us</h1>
          <p className="about-lead">
            Dopekit brings salons and independent nail professionals together in one place, making
            it easier to discover local services and book with the provider you choose.
          </p>
        </header>

        <div className="row g-3 g-md-4 about-highlights">
          {highlights.map(({ id, icon, title, text }) => (
            <div key={id} className="col-md-4">
              <article className="about-highlight-card h-100">
                <span className="about-highlight-icon" aria-hidden="true">
                  <i className={icon} />
                </span>
                <h2 className="about-highlight-title">{title}</h2>
                <p className="about-highlight-text">{text}</p>
              </article>
            </div>
          ))}
        </div>

        <div className="about-story">
          <h2 className="about-story-title">A marketplace built around choice</h2>
          <p>
            Browse local providers, compare their services and available times, then book at a salon
            or request a mobile appointment where offered. Each salon and technician manages their
            own profile and services, so you can choose the provider that best fits your needs.
          </p>
          <div className="about-actions">
            <Link to="/Services/discover" className="btn btn-primary">
              Discover providers
            </Link>
            <Link to="/signup" className="btn btn-outline-secondary">
              Join as a provider
            </Link>
          </div>
        </div>

        <LandingLocalTrust />

        <div className="about-contact">
          <h2 className="about-contact-title">Primary salon contact</h2>
          <p>
            These details belong to the primary salon profile, not to every provider on Dopekit.
            Visit a provider&apos;s profile for their contact information.
          </p>
          {hasContactDetails ? (
            <ul className="about-contact-list">
              {contactInfo.email && (
                <li>
                  <i className="fa-solid fa-envelope" aria-hidden="true" />
                  <span>
                    <strong>Email</strong>
                    <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
                  </span>
                </li>
              )}
              {contactInfo.phones.length > 0 && (
                <li>
                  <i className="fa-solid fa-phone" aria-hidden="true" />
                  <span>
                    <strong>Phone</strong>
                    {contactInfo.phones.map((phone, index) => (
                      <span key={phone}>
                        {index > 0 && <span className="about-contact-sep"> / </span>}
                        <a href={`tel:${phone}`}>{phone}</a>
                      </span>
                    ))}
                  </span>
                </li>
              )}
            </ul>
          ) : (
            <p className="about-contact-empty text-muted mb-0">
              Contact details will appear here once configured.{' '}
              <Link to="/Contact">Send us a message</Link>.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

export default AboutPage
