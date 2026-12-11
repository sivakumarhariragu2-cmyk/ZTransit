import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Compass,
  MapPin,
  Navigation,
  Radio,
  Route as RouteIcon,
  Search,
} from 'lucide-react';

const QUICK_ACCESS = [
  {
    title: 'Live Bus Tracking',
    description: 'View real-time GPS-confirmed and estimated MTC bus positions on the Chennai map.',
    to: '/live',
    icon: Radio,
    accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  {
    title: 'Route Explorer',
    description: 'Browse and filter Chennai MTC bus routes, full stop sequences, and route paths.',
    to: '/routes',
    icon: RouteIcon,
    accent: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400',
  },
  {
    title: 'Bus Stops',
    description: 'Search the GTFS stop directory for stop locations and upcoming bus arrivals.',
    to: '/stops',
    icon: MapPin,
    accent: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
  },
  {
    title: 'Schedules',
    description: 'Check upcoming arrivals, departures, delay minutes, and predicted times.',
    to: '/schedules',
    icon: Clock,
    accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
  },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from.trim()) params.set('from', from.trim());
    if (to.trim()) params.set('to', to.trim());
    navigate(`/planner?${params.toString()}`);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Navigation className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Initial Service Area: Chennai
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Chennai Public Transit, Simplified
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Discover Chennai MTC bus routes, locate nearby stops, inspect live schedules, and plan
              direct or connecting journeys across the city.
            </p>
          </div>
        </div>

        {/* Route Search */}
        <form
          onSubmit={handleSearch}
          className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60 md:grid-cols-[1fr_1fr_auto]"
        >
          <div>
            <label
              htmlFor="dashboard-from"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              From
            </label>
            <input
              id="dashboard-from"
              type="text"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="Origin stop or area (e.g. T. Nagar)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="dashboard-to"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              To
            </label>
            <input
              id="dashboard-to"
              type="text"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="Destination stop or area (e.g. Tambaram)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 md:w-auto"
            >
              <Search className="h-4 w-4" />
              Plan Journey
            </button>
          </div>
        </form>
      </section>

      {/* Quick Access */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Transit Features
          </h2>
          <Link
            to="/planner"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700 dark:text-teal-400"
          >
            <Compass className="h-4 w-4" />
            Open Journey Planner
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACCESS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-teal-500/50 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/40"
              >
                <div>
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 group-hover:translate-x-0.5 transition-transform dark:text-teal-400">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
