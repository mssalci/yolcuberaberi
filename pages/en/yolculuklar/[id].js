
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { auth, db } from "../../../firebase/firebaseConfig";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";

export default function TripDetail() {
  const router = useRouter();
  const { id } = router.query;

  const [trip, setTrip] = useState(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [tripLoading, setTripLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [matches, setMatches] = useState([]);
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [tripOwnerName, setTripOwnerName] = useState("");

  const today = new Date();
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setEmailVerified(currentUser?.emailVerified === true);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!router.isReady || !id) return;

    let cancelled = false;

    const fetchTrip = async () => {
      setTripLoading(true);

      try {
        const tripSnap = await getDoc(doc(db, "yolculuklar", id));

        if (!tripSnap.exists()) {
          if (!cancelled) setTrip(null);
          return;
        }

        const tripData = {
          id: tripSnap.id,
          ...tripSnap.data(),
        };

        if (cancelled) return;

        setTrip(tripData);

        if (tripData.kullaniciId) {
          const userSnap = await getDoc(
            doc(db, "kullanicilar", tripData.kullaniciId)
          );

          if (!cancelled) {
            setTripOwnerName(
              userSnap.exists()
                ? userSnap.data().adSoyad || "Unknown"
                : "Unknown"
            );
          }
        }
      } catch (error) {
        console.error("Could not fetch trip:", error);
        if (!cancelled) setTrip(null);
      } finally {
        if (!cancelled) setTripLoading(false);
      }
    };

    fetchTrip();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, id]);

  useEffect(() => {
    if (!router.isReady || !id) return;

    let cancelled = false;

    const fetchMatches = async () => {
      try {
        const matchesQuery = query(
          collection(db, "eslesmeler"),
          where("yolculukId", "==", id)
        );

        const snapshot = await getDocs(matchesQuery);
        const data = [];

        for (const matchDoc of snapshot.docs) {
          const matchData = matchDoc.data();

          let offer = null;
          let offerSenderName = "Unknown";

          if (matchData.teklifId) {
            const offerSnap = await getDoc(
              doc(db, "teklifler", matchData.teklifId)
            );

            if (offerSnap.exists()) {
              offer = offerSnap.data();
            }
          }

          if (matchData.teklifVerenId) {
            const offerSenderSnap = await getDoc(
              doc(db, "kullanicilar", matchData.teklifVerenId)
            );

            if (offerSenderSnap.exists()) {
              offerSenderName =
                offerSenderSnap.data().adSoyad || "Unknown";
            }
          }

          data.push({
            id: matchDoc.id,
            ...matchData,
            offer,
            offerSenderName,
          });
        }

        if (!cancelled) setMatches(data);
      } catch (error) {
        console.error("Could not fetch matches:", error);
      }
    };

    fetchMatches();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, id]);

  const handleSubmitOffer = async (e) => {
    e.preventDefault();

    if (loading) return;

    const currentUser = auth.currentUser;

    if (!currentUser) {
      alert("You must log in to submit an offer.");
      return;
    }

    try {
      setLoading(true);

      await currentUser.reload();

      const refreshedUser = auth.currentUser;

      if (!refreshedUser || !refreshedUser.emailVerified) {
        setUser(refreshedUser || null);
        setEmailVerified(false);

        alert(
          "You must verify your email address before submitting an offer."
        );
        return;
      }

      await refreshedUser.getIdToken(true);

      setUser(refreshedUser);
      setEmailVerified(true);

      if (!trip) {
        alert("Trip information has not loaded yet.");
        return;
      }

      if (trip.kullaniciId === refreshedUser.uid) {
        alert("You cannot submit an offer for your own trip.");
        return;
      }

      const parsedPrice = Number(price);

      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        alert("Please enter a valid price greater than zero.");
        return;
      }

      if (!date) {
        alert("Please select a delivery date.");
        return;
      }

      if (date < todayStr) {
        alert("The delivery date cannot be earlier than today.");
        return;
      }

      const existingOffersQuery = query(
        collection(db, "teklifler"),
        where("teklifVerenId", "==", refreshedUser.uid)
      );

      const existingOffersSnapshot = await getDocs(
        existingOffersQuery
      );

      if (!existingOffersSnapshot.empty) {
        alert(
          "You have already submitted an offer for another request or trip. You cannot submit another offer."
        );
        return;
      }

      const existingMatch = matches.some(
        (match) => match.teklifVerenId === refreshedUser.uid
      );

      if (existingMatch) {
        alert("You have already submitted an offer for this trip.");
        return;
      }

      const batch = writeBatch(db);
      const offerRef = doc(collection(db, "teklifler"));
      const matchRef = doc(collection(db, "eslesmeler"));

      batch.set(offerRef, {
        yolculukId: trip.id,
        teklifVerenId: refreshedUser.uid,
        fiyat: parsedPrice,
        not: note.trim(),
        tarih: date,
        olusturmaZamani: serverTimestamp(),
      });

      batch.set(matchRef, {
        yolculukId: trip.id,
        teklifId: offerRef.id,
        teklifVerenId: refreshedUser.uid,
        yolculukSahibiId: trip.kullaniciId,
        olusturmaZamani: serverTimestamp(),
      });

      await batch.commit();

      try {
        const idToken = await refreshedUser.getIdToken();

        const response = await fetch("/api/teklif-bildir", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            offerId: offerRef.id,
          }),
        });

        if (!response.ok) {
          console.error(
            "Offer email notification failed:",
            await response.text()
          );
        }
      } catch (notificationError) {
        console.error("Email notification error:", notificationError);
      }

      alert("Your offer and match have been created successfully.");

      setPrice("");
      setNote("");
      setDate("");

      router.reload();
    } catch (error) {
      console.error("Could not create offer:", error);

      if (error.code === "permission-denied") {
        alert(
          "You do not have permission to perform this action. Please check your email verification and account."
        );
      } else {
        alert("An error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTrip = async () => {
    const currentUser = auth.currentUser;

    if (
      !currentUser ||
      !trip ||
      trip.kullaniciId !== currentUser.uid
    ) {
      alert("You are not authorized to delete this trip.");
      return;
    }

    const confirmed = confirm(
      "Are you sure you want to delete this trip, its offers, matches, and messages?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      const matchesQuery = query(
        collection(db, "eslesmeler"),
        where("yolculukId", "==", trip.id)
      );

      const matchesSnapshot = await getDocs(matchesQuery);

      for (const matchDoc of matchesSnapshot.docs) {
        const messagesQuery = collection(
          db,
          "chat",
          matchDoc.id,
          "messages"
        );

        const messagesSnapshot = await getDocs(messagesQuery);

        for (const messageDoc of messagesSnapshot.docs) {
          await deleteDoc(messageDoc.ref);
        }

        await deleteDoc(matchDoc.ref);
      }

      const offersQuery = query(
        collection(db, "teklifler"),
        where("yolculukId", "==", trip.id)
      );

      const offersSnapshot = await getDocs(offersQuery);

      for (const offerDoc of offersSnapshot.docs) {
        await deleteDoc(offerDoc.ref);
      }

      await deleteDoc(doc(db, "yolculuklar", trip.id));

      alert("The trip, its offers, matches, and messages have been deleted.");

      router.push("/en/talepler?sekme=yolculuklar");
    } catch (error) {
      console.error("Error deleting trip:", error);

      if (error.code === "permission-denied") {
        alert("You do not have permission to delete this trip.");
      } else {
        alert(
          "An error occurred while deleting the trip. Some records may have been deleted."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const isTripOwner =
    !!user && !!trip && trip.kullaniciId === user.uid;

  if (!router.isReady || authLoading || tripLoading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <p className="text-slate-600">Loading...</p>
      </main>
    );
  }

  if (!trip) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm p-8 text-center">
          <p className="text-slate-600">This trip could not be found.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 md:py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="bg-[#12345A] text-white rounded-2xl p-6 md:p-8 shadow-sm">
          <p className="text-sm text-blue-200 mb-2">
            ALONGET Yolcu Beraberi
          </p>
          <h1 className="text-2xl md:text-3xl font-bold">
            Trip Details
          </h1>
          <p className="text-blue-100 mt-3 text-sm">
            Trip information
          </p>
        </section>

        <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
          <h2 className="text-lg font-semibold text-[#12345A] mb-4">
            Trip Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Departure</p>
              <p className="font-medium text-slate-800">
                {trip.kalkis || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Destination</p>
              <p className="font-medium text-slate-800">
                {trip.varis || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Date</p>
              <p className="font-medium text-slate-800">
                {trip.tarih || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Trip Owner</p>
              <p className="font-medium text-slate-800">
                {tripOwnerName || "-"}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 mt-3">
            <p className="text-xs text-slate-500 mb-1">Note</p>
            <p className="text-slate-800 whitespace-pre-wrap">
              {trip.not || "-"}
            </p>
          </div>

          {isTripOwner && (
            <button
              onClick={handleDeleteTrip}
              disabled={loading}
              className="mt-6 border border-red-200 text-red-600 px-5 py-2.5 rounded-xl hover:bg-red-50 disabled:opacity-50 transition"
            >
              {loading ? "Deleting..." : "Delete Trip"}
            </button>
          )}
        </section>

        {user && !isTripOwner && !emailVerified && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            You must verify your email address before submitting an offer.
          </div>
        )}

        {!user && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            You must log in to submit an offer.
          </div>
        )}

        {user && !isTripOwner && emailVerified && (
          <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
            <h2 className="text-lg font-semibold text-[#12345A] mb-4">
              Submit an Offer
            </h2>

            <form onSubmit={handleSubmitOffer} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Price (₺)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Delivery Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  min={todayStr}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Note
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  rows={3}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto bg-[#12345A] text-white px-6 py-3 rounded-xl hover:bg-[#1b4778] disabled:opacity-50 transition font-medium"
              >
                {loading ? "Submitting..." : "Submit Offer"}
              </button>
            </form>
          </section>
        )}

        {matches.length > 0 && isTripOwner && (
          <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
            <h2 className="text-xl font-semibold text-[#12345A] mb-4">
              Offers Received
            </h2>

            <ul className="space-y-3">
              {matches.map((match) => (
                <li
                  key={match.id}
                  className="border border-slate-100 rounded-xl p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-800">
                      Price: ₺{match.offer?.fiyat ?? "-"}
                    </p>
                    <p className="text-sm text-slate-600">
                      Offer Submitted By: {match.offerSenderName}
                    </p>
                    <p className="text-sm text-slate-600">
                      Delivery Date: {match.offer?.tarih || "-"}
                    </p>
                    <p className="text-sm text-slate-600">
                      Note: {match.offer?.not || "-"}
                    </p>
                  </div>

                  <button
                    onClick={() => router.push(`/en/chat/${match.id}`)}
                    className="bg-[#12345A] text-white px-4 py-2.5 rounded-xl hover:bg-[#1b4778] transition"
                  >
                    Open Chat
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
