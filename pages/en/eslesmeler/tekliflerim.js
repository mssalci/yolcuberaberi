
import { useEffect, useState } from "react";
import { auth, db } from "../../../firebase/firebaseConfig";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  deleteDoc,
} from "firebase/firestore";
import Link from "next/link";

export default function MyOffers() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((usr) => {
      setUser(usr);
      setAuthChecked(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchMatches = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const offersSnap = await getDocs(
          query(
            collection(db, "teklifler"),
            where("teklifVerenId", "==", user.uid)
          )
        );

        const matchesArr = [];

        for (const offerDoc of offersSnap.docs) {
          const offerData = offerDoc.data();

          const matchSnap = await getDocs(
            query(
              collection(db, "eslesmeler"),
              where("teklifId", "==", offerDoc.id)
            )
          );

          for (const matchDoc of matchSnap.docs) {
            const matchData = matchDoc.data();

            const requestId = matchData.talepId || offerData.talepId;
            const tripId = matchData.yolculukId || offerData.yolculukId;

            const requestDoc = requestId
              ? await getDoc(doc(db, "talepler", requestId))
              : null;

            const tripDoc = tripId
              ? await getDoc(doc(db, "yolculuklar", tripId))
              : null;

            matchesArr.push({
              id: matchDoc.id,
              type: requestId
                ? "request"
                : tripId
                ? "trip"
                : "unknown",

              request: requestDoc?.exists()
                ? { id: requestDoc.id, ...requestDoc.data() }
                : null,

              trip: tripDoc?.exists()
                ? { id: tripDoc.id, ...tripDoc.data() }
                : null,

              offer: { id: offerDoc.id, ...offerData },
            });
          }
        }

        setMatches(matchesArr);
      } catch (error) {
        console.error("Error fetching matches:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, [user]);

  const deleteMatch = async (matchId, offerId) => {
    if (
      !confirm(
        "Are you sure you want to delete this match, its messages, and its related offer?"
      )
    ) {
      return;
    }

    try {
      const messagesQuery = collection(
        db,
        "chat",
        matchId,
        "messages"
      );

      const messagesSnapshot = await getDocs(messagesQuery);

      for (const messageDoc of messagesSnapshot.docs) {
        await deleteDoc(messageDoc.ref);
      }

      await deleteDoc(doc(db, "eslesmeler", matchId));

      if (offerId) {
        await deleteDoc(doc(db, "teklifler", offerId));
      }

      setMatches((prev) =>
        prev.filter((match) => match.id !== matchId)
      );

      alert("The match, its messages, and offer have been deleted.");
    } catch (err) {
      console.error("Error deleting match:", err);
      alert("An error occurred while deleting.");
    }
  };

  if (!authChecked) return null;

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5">
            <p className="mb-3 text-slate-700">
              You need to log in to view your offers.
            </p>
            <Link
              href="/en/giris"
              className="inline-block rounded-lg bg-[#12345A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
            >
              Log in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const cardStyle =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3";

  const infoStyle =
    "rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 rounded-2xl bg-[#12345A] p-6 text-white shadow-md">
          <h1 className="text-2xl font-bold">My Offers</h1>
          <p className="mt-2 text-sm text-blue-100">
            Track your submitted offers, matches and conversations here.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
            Loading...
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
            You haven't submitted any offers yet.
          </div>
        ) : (
          <ul className="space-y-4">
            {matches.map((match) => (
              <li key={match.id} className={cardStyle}>
                {match.type === "request" && match.request ? (
                  <>
                    <div className="border-b border-slate-100 pb-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                        Request
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#12345A]">
                        {match.request.baslik || "-"}
                      </h2>
                    </div>

                    <div className={infoStyle}>
                      <p className="mb-1 font-semibold text-slate-500">
                        Request Description
                      </p>
                      <p
          className="break-all">{match.request.aciklama || "-"}
  </p>
                    </div>
                  </>
                ) : match.type === "trip" && match.trip ? (
                  <>
                    <div className="border-b border-slate-100 pb-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                        Trip
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#12345A]">
                        {match.trip.kalkis || "-"} → {match.trip.varis || "-"}
                      </h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className={infoStyle}>
                        <p className="mb-1 font-semibold text-slate-500">
                          Date
                        </p>
                        <p>{match.trip.tarih || "-"}</p>
                      </div>

                      <div className={infoStyle}>
                        <p className="mb-1 font-semibold text-slate-500">
                          Note
                        </p>
                        <p>{match.trip.not || "-"}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">
                    Related request or trip information could not be found.
                  </p>
                )}

                {match.offer && (
                  <>
                    <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                      <p className="mb-2 font-semibold text-[#12345A]">
                        Offer Information
                      </p>
                      <div className="space-y-1 text-sm text-slate-700">
                        <p>
                          <span className="font-semibold">Offer Price:</span>{" "}
                          ₺{match.offer.fiyat}
                        </p>
                        <p>
                          <span className="font-semibold">Offer Note:</span>{" "}
                          {match.offer.not || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      <Link
                        href={`/en/eslesmeler/tekliflerim/${match.offer.id}`}
                        className="rounded-lg bg-[#12345A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                      >
                        Offer Details
                      </Link>

                      <Link
                        href={`/en/chat/${match.id}`}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                      >
                        Message
                      </Link>

                      <button
                        onClick={() =>
                          deleteMatch(match.id, match.offer.id)
                        }
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        Delete Match and Offer
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
