import { useApi } from '../api'
import Page, { SectionTitle } from '../components/Page'

export default function About() {
  const { data } = useApi('/api/committee')
  return (
    <Page narrow>
      <SectionTitle>About us</SectionTitle>
      <p className="mt-4">
        Sahithya Samanvaya is the Telugu community committee of IIT Mandi. We organise festivals, games and
        celebrations, and this site is where you find events, register and see results.
      </p>
      <h2 className="mt-10 font-display text-2xl text-maroon">Core team</h2>
      <ul className="mt-3 space-y-2">
        {data?.members.map((m, i) => (
          <li key={i}>
            {m.name}{m.role === 'advisor' && <span className="ml-2 text-sm uppercase text-peacock">Faculty advisor</span>}
          </li>
        ))}
      </ul>
    </Page>
  )
}