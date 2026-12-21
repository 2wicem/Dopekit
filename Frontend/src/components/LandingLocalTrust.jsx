import './css/Landing.css'

const CLIENT_STORIES = [
  {
    id: 'wanjiku',
    name: 'Wanjiku N.',
    place: 'Client · Kikuyu',
    quote:
      'I compared two salons on Dopekit, booked a time, and showed up. The appointment was already on the salon’s calendar.',
  },
  {
    id: 'mercy',
    name: 'Mercy A.',
    place: 'Client · Kidfarmaco',
    quote:
      'Booked a freelancer for a home visit. Her portfolio and open times were on the platform, and she kept the slot.',
  },
  {
    id: 'faith',
    name: 'Faith K.',
    place: 'Freelance provider · Sigona',
    quote:
      'Clients find me on Dopekit instead of only through WhatsApp. I set my schedule and they book the times I actually have.',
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
    id: 'what',
    question: 'What is Dopekit?',
    answer:
      'Dopekit is a booking marketplace for clients and independent service providers. Discover salons and professionals for hair, beauty, nails, spa, and more.',
  },
  {
    id: 'book',
    question: 'How do I book?',
    answer:
      'Choose a salon or a freelance technician, pick an open slot, and confirm online. Each professional keeps their own schedule.',
  },
  {
    id: 'join',
    question: 'How do providers join?',
    answer:
      'Create an account and list your salon or independent profile. Set your services, prices and availability so clients can discover and book you.',
  },
]

const LandingLocalTrust = () => (
  <section className="landing-trust" aria-labelledby="landing-trust-heading">
    <div className="container landing-trust-inner">
      <header className="landing-trust-header">
        <p className="landing-trust-eyebrow">Clients · Salons · Freelancers</p>
        <h2 id="landing-trust-heading">Booked on Dopekit</h2>
        <p className="landing-trust-lead">
          Clients find a salon or a freelancer. Providers get a public profile and a calendar
          people can actually book — for whatever service they offer.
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
        <h3>Where people book</h3>
        <p>
          Provider availability and mobile service areas vary. Browse listings in Kiambu and
          Nairobi to see what is available near you.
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
