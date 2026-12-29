import Link from "next/link";
import { ButtonLink } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-5 py-16">
      <p className="text-sm font-medium text-indigo-700">For small WooCommerce stores</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        See which product problems your customers keep reporting, with the original reviews as proof.
      </h1>
      <p className="mt-4 text-lg text-slate-600">
        Connect your store once. We read every review, group the complaints that repeat, rank them by how much they
        matter and suggest what to fix. Every insight links to the real reviews behind it.
      </p>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-slate-700">
        <span className="font-medium">Example:</span> “Customers report that this shirt runs small. Update the size guide.” Open
        the reviews behind it with one click.
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/demo">Try the demo, no sign-up</ButtonLink>
        <ButtonLink href="/sign-up" variant="secondary">
          Connect your store
        </ButtonLink>
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </main>
  );
}
