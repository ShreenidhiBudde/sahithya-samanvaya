import Page, { SectionTitle } from '../components/Page'

const QA = [
  ['Who can register for events?', 'Any IIT Mandi student logged in with their institute email. Some events are for freshers only.'],
  ['Can I withdraw after registering?', 'Yes, until registration closes. After that, only the core team can remove you, so please contact us.'],
  ['How are cricket teams made?', 'The core team forms teams that mix all years fairly, then publishes them on the event page.'],
  ['How do I register a team for badminton or rangoli?', 'One captain fills in the team name and each member’s full name and institute email.'],
  ['How do I volunteer?', 'Use the Volunteer box on the festival page while signup is open.'],
  ['Is the complaint box private?', 'Confidential complaints are visible to all core members. Anonymous ones store no name, email or IP.'],
]

export default function Faq() {
  return (
    <Page narrow>
      <SectionTitle>Frequently asked questions</SectionTitle>
      <div className="mt-6 space-y-5">
        {QA.map(([q, a]) => (
          <div key={q}>
            <h2 className="font-bold text-maroon">{q}</h2>
            <p className="mt-1">{a}</p>
          </div>
        ))}
      </div>
    </Page>
  )
}