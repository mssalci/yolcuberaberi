
import Head from "next/head";
import Link from "next/link";
import {
  CalendarDays,
  PackageSearch,
  Users,
  ArrowRight,
} from "lucide-react";

export default function EnglishHomePage() {
  return (
    <>
      <Head>
        <title>ALONGET | Travel Together</title>
        <meta
          name="description"
          content="Connect travelers with people who want items brought from abroad. Create a request and find your traveler with ALONGET."
        />
        <meta property="og:title" content="ALONGET | Travel Together" />
        <meta
          property="og:description"
          content="Bring items, turn your journey into an opportunity to earn."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://alonget.com/en" />
        <meta
          property="og:image"
          content="https://alonget.com/og-image.png"
        />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#12345A" />
      </Head>

      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
        <div className="mx-auto max-w-6xl space-y-10">

          {/* Introduction */}
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="bg-[#12345A] px-6 py-10 text-white sm:px-10 sm:py-14">
              <p className="mb-3 text-sm font-semibold tracking-wide text-blue-200">
                ALONGET TRAVEL TOGETHER
              </p>

              <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
                Want to have your items delivered at an affordable price?
                Find a traveler!
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                Use the menu above to browse requests, create new requests,
                or manage your matches.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/en/talep"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#12345A] transition hover:bg-blue-50"
                >
                  Create Request
                  <ArrowRight size={17} />
                </Link>

                <Link
                  href="/en/talepler"
                  className="inline-flex items-center justify-center rounded-xl border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Browse Requests
                </Link>
              </div>
            </div>
          </section>

          {/* How It Works */}
          <section>
            <div className="mb-7 text-center">
              <h2 className="text-2xl font-bold text-[#12345A] sm:text-3xl">
                How It Works
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Find your traveler or turn your journey into an opportunity to earn.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">

              <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
                  <PackageSearch className="h-7 w-7 text-[#1455A0]" />
                </div>

                <h3 className="mt-5 font-bold text-[#12345A]">
                  Create an item request or list your upcoming trip
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Describe the item you want and specify the country you want
                  it brought from, or enter your destination and travel date.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
                  <CalendarDays className="h-7 w-7 text-[#1455A0]" />
                </div>

                <h3 className="mt-5 font-bold text-[#12345A]">
                  Make or receive offers and find your travel match
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Match with a traveler visiting the relevant destination
                  on the right date.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
                  <Users className="h-7 w-7 text-[#1455A0]" />
                </div>

                <h3 className="mt-5 font-bold text-[#12345A]">
                  Receive your item and get paid
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Complete the handover and receive your item.
                </p>
              </div>

            </div>
          </section>

          {/* Contact */}
          <footer className="border-t border-slate-200 py-6 text-center">
            <Link
              href="/en/iletisim"
              className="text-sm font-semibold text-[#1455A0] hover:underline"
            >
              Contact
            </Link>
          </footer>

        </div>
      </main>
    </>
  );
}
