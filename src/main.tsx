import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout.tsx'
import { RecordProvider } from './record.tsx'
import EntriesPage from './pages/Entries.tsx'
import EntryPage from './pages/Entry.tsx'
import HomePage from './pages/Home.tsx'
import HowPage from './pages/How.tsx'
import StagePage from './pages/Stage.tsx'
import './styles.css'

/** A part this page can't show is said, never a blank page. */
class Shown extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <p className="mx-auto max-w-xl px-6 py-16 text-center text-slate-500">This page couldn’t be shown. That says nothing about the record itself: <a href="/" className="font-semibold underline">go back to it</a>, or use the open-source checker.</p>
      : this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Shown><RecordProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="stage/:index" element={<StagePage />} />
            <Route path="entries" element={<EntriesPage />} />
            <Route path="entries/:index" element={<EntryPage />} />
            <Route path="how-it-works" element={<HowPage />} />
            <Route path="*" element={<p className="py-16 text-center text-slate-500">Nothing here.</p>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </RecordProvider></Shown>
  </StrictMode>,
)
