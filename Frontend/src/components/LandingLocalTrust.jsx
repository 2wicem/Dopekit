import './css/Landing.css'

const CLIENT_STORIES = [
  {
    id: 'mercy',
    name: 'Mercy A.',
    place: 'Kidfarmaco',
    quote:
      'They came to my place for a pedicure before an event. Clean work and they kept the time they promised.',
  },
  {
    id: 'faith',
    name: 'Faith K.',
    place: 'Sigona',
    quote:
      'Acrylics and overlay without the guesswork. I picked the technician on the site and paid at the salon.',
  },
]

const KIAMBU_AREAS = [
  'Kikuyu Town',
  'Kidfarmaco',
  'Zambezi',
  'Sigona',
  'Muthiga',
  'Wangige',
  'Kabete',
  'Limuru',
  'Kiambu Town',
  'Ruiru',
]

const NAIROBI_AREAS = [
  'Westlands',
  'Kilimani',
  'Lavington',
  'South C',
  'Kasarani',
  'Githurai',
  'CBD',
  'Riruta',
]

const FAQS = [
  {
    id: 'where',
    question: 'Where can I book?',
    answer:
      'Browse salon and technician profiles to see their locations and service areas. Mobile appointments are available where the provider offers them.',
  },
  {
    id: 'book',
    question: 'How do I book a manicure or pedicure?',
    answer:
      'Choose a salon or freelance technician, pick a 2-hour slot, and confirm online. You can also walk in and the technician or salon owner will log the job.',
  },
  {
    id: 'services',
    question: 'What services can I find?',
    answer:
      'Services vary by provider and may include gel, builder, tips, acrylics, manicures and pedicures. Check each profile for its current services and booking options.',
  },
]

const LandingLocalTrust = () => (
  <section className="landing-trust" aria-labelledby="landing-trust-heading">
    <div className="container landing-trust-inner">
      <header className="landing-trust-header">
        <p className="landing-trust-eyebrow">Kikuyu · Kiambu · Nairobi</p>
        <h2 id="landing-trust-heading">What visitors say</h2>
        <p className="landing-trust-lead">
          Browse local providers, compare services and availability, and choose a salon visit or
          mobile appointment that fits your plans.
        </p>
      </header>

      <div className="landing-trust-quotes">
        {CLIENT_STORIES.map((story) => (
          <figure key={story.id} className="landing-trust-quote">
            <div className="landing-trust-stars" aria-label="5 stars">
              ★★★★★
            </div>
            <blockquote>{story.quote}</blockquote>
            <figcaption>
              <strong>{story.name}</strong>
              <span>{story.place}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="landing-trust-areas">
        <h3>Explore providers by area</h3>
        <p>
          Available salons and mobile service areas vary by provider. Browse listings to find
          options in:
        </p>
        <p className="landing-trust-area-label">Kiambu</p>
        <ul>
          {KIAMBU_AREAS.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
        <p className="landing-trust-area-label">Nairobi</p>
        <ul>
          {NAIROBI_AREAS.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
      </div>

      <div className="landing-trust-faq">
        <h3>Questions visitors ask</h3>
        {FAQS.map((item) => (
          <details key={item.id}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
)

export default LandingLocalTrust
