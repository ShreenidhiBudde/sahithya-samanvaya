import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AdminOnly from './components/AdminOnly'
import Home from './pages/Home'
import Festival from './pages/Festival'
import Event from './pages/Event'
import Complaint from './pages/Complaint'
import About from './pages/About'
import Faq from './pages/Faq'
import FestivalForm from './pages/admin/FestivalForm'
import EventForm from './pages/admin/EventForm'
import Registrations from './pages/admin/Registrations'
import TeamsResults from './pages/admin/TeamsResults'
import Volunteers from './pages/admin/Volunteers'
import Community from './pages/admin/Community'
import Complaints from './pages/admin/Complaints'
import Committee from './pages/admin/Committee'
import Page from './components/Page'

const admin = el => <AdminOnly>{el}</AdminOnly>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/festivals/:id" element={<Festival />} />
        <Route path="/events/:id" element={<Event />} />
        <Route path="/complaints" element={<Complaint />} />
        <Route path="/admin/committee" element={admin(<Committee />)} />
        <Route path="/admin/complaints" element={admin(<Complaints />)} />
        <Route path="/admin/community" element={admin(<Community />)} />
        <Route path="/admin/festivals/new" element={admin(<FestivalForm />)} />
        <Route path="/admin/festivals/:id/edit" element={admin(<FestivalForm />)} />
        <Route path="/admin/festivals/:id/volunteers" element={admin(<Volunteers />)} />
        <Route path="/admin/festivals/:fid/events/new" element={admin(<EventForm />)} />
        <Route path="/admin/events/:id/edit" element={admin(<EventForm />)} />
        <Route path="/admin/events/:id/registrations" element={admin(<Registrations />)} />
        <Route path="/admin/events/:id/teams" element={admin(<TeamsResults />)} />
        <Route path="*" element={<Page><p>Page not found.</p></Page>} />
      </Route>
    </Routes>
  )
}