
import { Routes, Route, Link, NavLink } from 'react-router-dom'
import Dashboard from './Dashboard'
import BudgetPlanner from './BudgetPlanner'
import Analytics from './Analytics'
import Chat from './Chat'
import Goals from './Goals'

export default function App() {
  return (
    <div>
      <div className="container py-6">
        <nav className="flex items-center justify-between mb-6">
          <Link to="/" className="text-2xl font-bold text-gray-900">₹ Finance AI</Link>
          <div className="flex gap-4">
            <NavLink to="/" className="hover:underline text-gray-700">Dashboard</NavLink>
            <NavLink to="/budget" className="hover:underline text-gray-700">Budget Planner</NavLink>
            <NavLink to="/analytics" className="hover:underline text-gray-700">Analytics</NavLink>
            <NavLink to="/chat" className="hover:underline text-gray-700">AI Chat</NavLink>
            <NavLink to="/goals" className="hover:underline text-gray-700">Goals</NavLink>
          </div>
        </nav>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/budget" element={<BudgetPlanner />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/goals" element={<Goals />} />
        </Routes>
      </div>
    </div>
  )
}
