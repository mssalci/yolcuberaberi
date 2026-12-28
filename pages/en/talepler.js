
import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { useAuth } from "../../context/AuthContext";

export default function TripsAndRequests() {
  const [activeTab, setActiveTab] = useState("requests");
  const [requests, setRequests] = useState([]);
  const [trips, setTrips] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [search, setSearch] = useState("");
  const [filtered, setFiltered] = useState(false);

  const { user, loading } = useAuth();

  // REQUESTS
  const fetchRequests = async () => {
    const q = query(
      collection(db, "talepler"),
      orderBy("tarih", "desc"),
      limit(9)
    );

    const snapshot = await getDocs(q);
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setRequests(data);
    setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
    setHasMore(snapshot.docs.length === 9);
    setFiltered(false);
  };

  const loadMore = async () => {
    if (!lastDoc) return;

    const q = query(
      collection(db, "talepler"),
      orderBy("tarih", "desc"),
      startAfter(lastDoc),
      limit(9)
    );

    const snapshot = await getDocs(q);
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setRequests((prev) => [...prev, ...data]);
    setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);

    if (snapshot.docs.length < 9) {
      setHasMore(false);
    }
  };

  const handleFilterRequests = async (e) => {
    e.preventDefault();

    const keyword = search.trim().toLowerCase();

    if (!keyword) return fetchRequests();

    const snapshot = await getDocs(collection(db, "talepler"));

    const data = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter(
        (request) =>
          request.ulke?.toLowerCase().includes(keyword) ||
          request.sehir?.toLowerCase().includes(keyword)
      );

    setRequests(data);
    setHasMore(false);
    setFiltered(true);
  };

  // TRIPS
  const fetchTrips = async () => {
    const snapshot = await getDocs(
      query(
        collection(db, "yolculuklar"),
        orderBy("tarih", "desc")
      )
    );

    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setTrips(data);
    setFiltered(false);
  };

  const handleFilterTrips = async (e) => {
    e.preventDefault();

    const keyword = search.trim().toLowerCase();

    if (!keyword) return fetchTrips();

    const snapshot = await getDocs(collection(db, "yolculuklar"));

    const data = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter(
        (trip) =>
          trip.kalkis?.toLowerCase().includes(keyword) ||
          trip.varis?.toLowerCase().includes(keyword)
      );

    setTrips(data);
    setFiltered(true);
  };

  useEffect(() => {
    if (user && activeTab === "requests") {
      fetchRequests();
    } else if (user) {
      fetchTrips();
    }
  }, [activeTab, user]);

  const clearFilter = () => {
    setSearch("");

    if (activeTab === "requests") {
      fetchRequests();
    } else {
      fetchTrips();
    }
  };

  return (
    <>
      <Head>
        <title>Requests & Trips | ALONGET</title>
        <meta
          name="description"
          content="Browse travel requests and trips on ALONGET."
        />
      </Head>

      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <section className="max-w-6xl mx-auto">

          {/* HEADER */}
          <div className="bg-[#12345A] text-white rounded-2xl p-6 sm:p-8 mb-6 shadow-sm">
            <h1 className="text-2xl sm:text-3xl font-bold">
              Requests and Trips
            </h1>
            <p className="text-blue-100 mt-2 text-sm sm:text-base">
              Browse available requests and trips.
            </p>
          </div>

          {/* TABS */}
          <div className="bg-white rounded-2xl p-2 shadow-sm mb-6 flex gap-2">
            <button
              onClick={() => setActiveTab("requests")}
              className={`flex-1 px-4 py-3 rounded-xl text-sm sm:text-base font-semibold transition ${
                activeTab === "requests"
                  ? "bg-[#12345A] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              All Requests
            </button>

            <button
              onClick={() => setActiveTab("trips")}
              className={`flex-1 px-4 py-3 rounded-xl text-sm sm:text-base font-semibold transition ${
                activeTab === "trips"
                  ? "bg-[#12345A] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              All Trips
            </button>
          </div>

          {!user && !loading && (
            <div className="bg-white rounded-2xl p-6 shadow-sm text-center">
              <p className="text-slate-600">
                Please log in to view requests and trips.
              </p>
              <Link
                href="/en/giris"
                className="inline-block mt-3 bg-[#12345A] text-white px-5 py-2 rounded-xl font-semibold hover:bg-[#1b4778] transition"
              >
                Log In
              </Link>
            </div>
          )}

          {user && (
            <>
              {/* SEARCH */}
              <form
                onSubmit={
                  activeTab === "requests"
                    ? handleFilterRequests
                    : handleFilterTrips
                }
                className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm mb-6 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  placeholder={
                    activeTab === "requests"
                      ? "Country / City"
                      : "Departure / Destination"
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="flex-1 min-w-0 border border-slate-200 px-4 py-3 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                />

                <button
                  type="submit"
                  className="bg-[#12345A] text-white px-6 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                >
                  Filter
                </button>

                {filtered && (
                  <button
                    type="button"
                    onClick={clearFilter}
                    className="bg-slate-100 text-slate-700 px-6 py-3 rounded-xl font-semibold hover:bg-slate-200 transition"
                  >
                    Clear
                  </button>
                )}
              </form>

              {/* REQUEST CARDS */}
              {activeTab === "requests" ? (
                <>
                  {requests.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 shadow-sm text-center text-slate-500">
                      No requests found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      {requests.map((request) => (
                        <div
                          key={request.id}
                          className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition flex flex-col"
                        >
                          <h3 className="text-lg font-bold text-[#12345A] mb-3 line-clamp-2">
                            {request.baslik}
                          </h3>

                          <p className="text-sm text-slate-600 mb-4 line-clamp-3 flex-1">
                            {request.aciklama}
                          </p>

                          <div className="bg-slate-50 rounded-xl p-3 mb-4">
                            <p className="text-sm text-slate-600">
                              <span className="font-semibold text-slate-700">
                                Country / City:
                              </span>{" "}
                              {request.ulke}
                            </p>
                          </div>

                          <Link
                            href={`/en/talepler/${request.id}`}
                            className="block text-center bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                          >
                            View Details
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}

                  {hasMore && (
                    <div className="text-center mt-8">
                      <button
                        onClick={loadMore}
                        className="bg-white border border-[#12345A] text-[#12345A] px-7 py-3 rounded-xl font-semibold hover:bg-blue-50 transition"
                      >
                        Load More
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* TRIP CARDS */
                <>
                  {trips.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 shadow-sm text-center text-slate-500">
                      No trips found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      {trips.map((trip) => (
                        <div
                          key={trip.id}
                          className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition flex flex-col"
                        >
                          <h3 className="text-lg font-bold text-[#12345A] mb-4">
                            Trip
                          </h3>

                          <div className="bg-slate-50 rounded-xl p-4 space-y-3 mb-4 flex-1">
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Departure:</span>{" "}
                              {trip.kalkis}
                            </p>
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Destination:</span>{" "}
                              {trip.varis}
                            </p>
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Date:</span>{" "}
                              {trip.tarih}
                            </p>
                          </div>

                          <Link
                            href={`/en/yolculuklar/${trip.id}`}
                            className="block text-center bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                          >
                            View Details
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
