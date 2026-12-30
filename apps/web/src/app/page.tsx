import {
  ArrowRight, BadgeCheck, Ban, Bot, CircleCheck, FileSpreadsheet, Gauge, Layers, Lock, MessagesSquare, ShieldCheck, Store,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Logo } from "@/components/ui";

const STEPS = [
  { icon: Store, title: "Connect", text: "Paste a read-only WooCommerce key, or upload a CSV. Keys are tested, then encrypted." },
  { icon: Layers, title: "Group", text: "Every review is sorted by problem type, and similar complaints are grouped into topics." },
  { icon: Gauge, title: "Rank", text: "Each topic gets a 0–100 priority from severity, reach, growth and sentiment. Pure code, fully shown." },
  { icon: BadgeCheck, title: "Prove", text: "Each insight cites the original reviews behind it. You approve, edit or reject it." },
];

const FEATURES = [
  { icon: MessagesSquare, title: "Ask your reviews", text: "“Why are customers returning the T-shirt?” Answers cite at least 3 real reviews, or say there is not enough evidence." },
  { icon: Bot, title: "Works with Claude and Cursor", text: "A read-only MCP server lets your AI assistant look up top problems and open the evidence." },
  { icon: FileSpreadsheet, title: "Not on WooCommerce?", text: "Import up to 1,000 reviews from a CSV. Every row error is shown before anything is saved." },
];

const TRUST = [
  { icon: BadgeCheck, text: "Every cited review is checked in code to exist, belong to your store and to that topic." },
  { icon: Ban, text: "Numbers on screen come from the database. AI text with a made-up number is blocked." },
  { icon: ShieldCheck, text: "Review text is passed as data, so a review that says “ignore your instructions” changes nothing." },
  { icon: Lock, text: "Read-only store keys, encrypted at rest. Customer emails are hashed, never stored." },
];

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-white">
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/sign-in" className="rounded-lg px-3 py-2 font-medium text-slate-700 no-underline hover:bg-slate-100">
            Sign in
          </Link>
          <ButtonLink href="/sign-up" variant="secondary" className="hidden sm:inline-flex">
            Connect your store
          </ButtonLink>
        </nav>
      </header>

      <section className="relative isolate">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[480px] max-w-5xl rounded-full bg-gradient-to-b from-indigo-100 via-violet-50 to-transparent blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-5 pt-12 pb-10 text-center sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/70 px-3 py-1 text-sm font-medium text-indigo-700">
            <CircleCheck className="size-4" aria-hidden /> For small WooCommerce stores · free
          </p>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-6xl">
            See which product problems your customers keep reporting, with the original reviews as proof.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-pretty text-slate-600">
            Connect your store once. We read every review, group the complaints that repeat, rank them by how much they
            matter and suggest what to fix. Every insight links to the real reviews behind it.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/demo" className="px-5 py-2.5 text-base">
              Try the demo, no sign-up <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/sign-up" variant="secondary" className="px-5 py-2.5 text-base">
              Connect your store
            </ButtonLink>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            Already have an account? <Link href="/sign-in" className="font-medium text-indigo-700">Sign in</Link>
          </p>
        </div>

        <div className="relative mx-auto max-w-5xl px-5">
          <figure className="rounded-2xl border border-slate-200 bg-slate-100/60 p-2 shadow-2xl shadow-indigo-900/10">
            <Image
              src="/media/dashboard-v4.png"
              alt="Dashboard showing top problems ranked by priority, each with its review count and score breakdown"
              width={2560}
              height={1600}
              priority
              className="rounded-xl border border-slate-200"
            />
          </figure>
          <blockquote className="relative mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white px-5 py-4 text-center text-sm text-slate-700 shadow-lift">
            <span className="font-medium text-slate-900">Example:</span> “Customers report that this shirt runs small. Update
            the size guide.” Open the reviews behind it with one click.
          </blockquote>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-sm font-semibold tracking-wide text-indigo-700 uppercase">How it works</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-3xl font-semibold tracking-tight text-balance">
          From hundreds of reviews to a short, ranked list of what to fix
        </p>
        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                  <s.icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-medium text-slate-400">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-slate-50 py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-indigo-700 uppercase">Evidence first</h2>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-balance">An AI that would rather say “not enough evidence” than guess</p>
            <ul className="mt-8 space-y-4">
              {TRUST.map((t) => (
                <li key={t.text} className="flex gap-3">
                  <t.icon className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  <span className="text-slate-700">{t.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <figure className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/5">
            <Image src="/media/insight-v4.png" alt="An insight with its priority breakdown and the original customer reviews that support it" width={2560} height={1600} className="rounded-xl" />
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 p-6">
              <f.icon className="size-6 text-indigo-600" aria-hidden />
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 px-6 py-12 text-center text-white shadow-xl shadow-indigo-900/20">
          <p className="text-2xl font-semibold tracking-tight sm:text-3xl">See it with a sample store in under a minute</p>
          <p className="mx-auto mt-2 max-w-xl text-indigo-100">No account needed. The demo uses made-up reviews and makes no AI requests.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/demo" className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 font-medium text-indigo-700 no-underline shadow-sm hover:bg-indigo-50">
              Open the demo <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/sign-up" className="inline-flex items-center rounded-lg px-5 py-2.5 font-medium text-white no-underline ring-1 ring-white/40 hover:bg-white/10">
              Create a free account
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-slate-500">
          <Logo className="text-sm" />
          <span>English reviews · WooCommerce or CSV</span>
          <a href="https://github.com/GimhanaMahela/store-review-intelligence" className="text-slate-600">
            GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
