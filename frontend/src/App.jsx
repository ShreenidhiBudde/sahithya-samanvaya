import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AdminOnly from './components/AdminOnly'
import Home from './pages/Home'
import Festival from './pages/Festival'
import Event from './pages/Event'
import FestivalForm from './pages/admin/FestivalForm'
import EventForm from './pages/admin/EventForm'
import Page from './components/Page'
import Registrations from './pages/admin/Registrations'
import TeamsResults from './pages/admin/TeamsResults'

const admin = el => <AdminOnly>{el}</AdminOnly>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/festivals/:id" element={<Festival />} />
        <Route path="/events/:id" element={<Event />} />
        <Route path="/admin/festivals/new" element={admin(<FestivalForm />)} />
        <Route path="/admin/festivals/:id/edit" element={admin(<FestivalForm />)} />
        <Route path="/admin/festivals/:fid/events/new" element={admin(<EventForm />)} />
        <Route path="/admin/events/:id/edit" element={admin(<EventForm />)} />
        <Route path="*" element={<Page><p>Page not found.</p></Page>} />
        <Route path="/admin/events/:id/registrations" element={admin(<Registrations />)} />
        <Route path="/admin/events/:id/teams" element={admin(<TeamsResults />)} />
      </Route>
    </Routes>
  )
}