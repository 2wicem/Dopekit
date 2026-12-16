import { Link } from 'react-router-dom'
import { useContactInfo } from '../hooks/useContactInfo'
import { usePageSeo } from '../hooks/usePageSeo'
import LandingLocalTrust from './LandingLocalTrust'
import './css/About.css'

const highlights = [
  {
    id: 'clients',
    icon: 'fa-solid fa-calendar-check',
    title: 'Book in a few taps',
    text: 'Clients compare independent salons and freelance artists, then lock a time without calling around.',
  },
  {
    id: 'pros',
    icon: 'fa-solid fa-store',
    title: 'A storefront for pros',
    text: 'Salons and freelancers market their work, publish open slots, and take bookings on one platform.',
  },
  {
    id: 'schedule',
    icon: 'fa-solid fa-mobile-screen-button',
    title: 'Scheduling that stays clear',
    text: 'Confirmed slots and booking updates so clients, technicians, and salon owners share the same calendar.',
  },
]

const AboutPage = () => {
  usePageSeo({
    title: 'About Dopekit | Salon booking platform',
    description:
      'Dopekit is a marketplace where clients book salons and freelancers across hair, beauty, nails, spa, and more.',
  })
  const { contactInfo, hasContactDetails } = useContactInfo()

  return (
    <section className="section-band section-band--alt about-page">
      <div className="container page-section about-section">
        <header className="about-header text-center">
          <span className="about-eyebrow">The platform</span>
          <h1 className="about-title">About Dopekit</h1>
          <p className="about-lead">
            Dopekit is a booking platform for clients and salon service providers — hair, beauty,
            nails, spa, and more. Market your work, set your schedule, and take appointments in one place.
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
          <h2 className="about-story-title">How it works</h2>
          <p>
            Clients browse salons and freelancers, compare their work, and book the service they want.
            Providers keep their own profile, prices, and calendar — whether they offer hair, beauty,
            nails, spa, or something else. Each salon and freelancer still runs their own appointments.
          </p>
          <div className="about-actions">
            <Link to="/Services" className="btn btn-primary">
              View services
            </Link>
            <Link to="/Contact" className="btn btn-outline-secondary">
              Get in touch
            </Link>
          </div>
        </div>

        <LandingLocalTrust />

        <div className="about-contact">
          <h2 className="about-contact-title">Contact us</h2>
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
