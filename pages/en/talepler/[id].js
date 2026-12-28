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

export default function RequestDetail() {
  const router = useRouter();
  const { id } = router.query;

  const [request, setRequest] = useState(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState(true);
  const [matches, setMatches] = useState([]);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [emailVerified, setEmailVerified] = useState(false);
  const [requestOwnerName, setRequestOwnerName] = useState("");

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

    const fetchRequest = async () => {
      setRequestLoading(true);

      try {
        const requestSnap = await getDoc(doc(db, "talepler", id));

        if (!requestSnap.exists()) {
          if (!cancelled) setRequest(null);
          return;
        }

        const requestData = {
          id: requestSnap.id,
          ...requestSnap.data(),
        };

        if (cancelled) return;

        setRequest(requestData);

        if (requestData.kullaniciId) {
          const userSnap = await getDoc(
            doc(db, "kullanicilar", requestData.kullaniciId)
          );

          if (!cancelled) {
            setRequestOwnerName(
              userSnap.exists()
                ? userSnap.data().adSoyad || "Unknown"
                : "Unknown"
            );
          }
        }
      } catch (error) {
        console.error("Error fetching request:", error);
        if (!cancelled) setRequest(null);
      } finally {
        if (!cancelled) setRequestLoading(false);
      }
    };

    fetchRequest();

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
          where("talepId", "==", id)
        );

        const snapshot = await getDocs(matchesQuery);
        const data = [];

        for (const matchDoc of snapshot.docs) {
          const matchData = matchDoc.data();
          let offer = null;

          if (matchData.teklifId) {
            const offerSnap = await getDoc(
              doc(db, "teklifler", matchData.teklifId)
            );

            if (offerSnap.exists()) {
              offer = offerSnap.data();
            }
          }

          data.push({
            id: matchDoc.id,
            ...matchData,
            offer,
          });
        }

        if (!cancelled) setMatches(data);
      } catch (error) {
        console.error("Error fetching matches:", error);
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

      if (!request) {
        alert("Request information has not loaded yet.");
        return;
      }

      if (request.kullaniciId === refreshedUser.uid) {
        alert("You cannot submit an offer for your own request.");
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
        alert("You have already submitted an offer for this request.");
        return;
      }

      const batch = writeBatch(db);
      const offerRef = doc(collection(db, "teklifler"));
      const matchRef = doc(collection(db, "eslesmeler"));

      batch.set(offerRef, {
        talepId: request.id,
        teklifVerenId: refreshedUser.uid,
        fiyat: parsedPrice,
        not: note.trim(),
        tarih: date,
        olusturmaZamani: serverTimestamp(),
      });

      batch.set(matchRef, {
        talepId: request.id,
        teklifId: offerRef.id,
        teklifVerenId: refreshedUser.uid,
        talepSahibiId: request.kullaniciId,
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
      console.error("Offer/match error:", error);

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

  const handleDeleteRequest = async () => {
    const currentUser = auth.currentUser;

    if (
      !currentUser ||
      !request ||
      request.kullaniciId !== currentUser.uid
    ) {
      alert("You are not authorized to delete this request.");
      return;
    }

    const confirmed = confirm(
      "Are you sure you want to delete this request, its offers, matches, and messages?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      const matchesQuery = query(
        collection(db, "eslesmeler"),
        where("talepId", "==", request.id)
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
        where("talepId", "==", request.id)
      );

      const offersSnapshot = await getDocs(offersQuery);

      for (const offerDoc of offersSnapshot.docs) {
        await deleteDoc(offerDoc.ref);
      }

      await deleteDoc(doc(db, "talepler", request.id));

      alert(
        "The request, its offers, matches, and messages have been deleted."
      );

      router.push("/en/talepler");
    } catch (error) {
      console.error("Error deleting request:", error);

      if (error.code === "permission-denied") {
        alert("You do not have permission to delete this request.");
      } else {
        alert(
          "An error occurred while deleting the request. Some records may have been deleted."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const isRequestOwner =
    !!user && !!request && request.kullaniciId === user.uid;

  if (!router.isReady || authLoading || requestLoading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <p className="text-slate-600">Loading...</p>
      </main>
    );
  }

  if (!request) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm p-8 text-center">
          <p className="text-slate-600">
            This request could not be found.
          </p>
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
          <h1 className="text-2xl md:text-3xl font-bold break-words">
            {request.baslik}
          </h1>
          <p className="text-blue-100 mt-3 text-sm">
            Request details
          </p>
        </section>

        <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
          <h2 className="text-lg font-semibold text-[#12345A] mb-3">
            Request Description
          </h2>

          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
            {request.aciklama}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Country / City</p>
              <p className="font-medium text-slate-800">
                {request.ulke || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Date</p>
              <p className="font-medium text-slate-800">
                {request.tarih?.toDate?.().toLocaleDateString("en-GB") || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Budget</p>
              <p className="font-medium text-slate-800">
                {request.butce || "-"}
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-1">Request Owner</p>
              <p className="font-medium text-slate-800">
                {requestOwnerName || "-"}
              </p>
            </div>
          </div>

          {isRequestOwner && (
            <button
              onClick={handleDeleteRequest}
              disabled={loading}
              className="mt-6 border border-red-200 text-red-600 px-5 py-2.5 rounded-xl hover:bg-red-50 disabled:opacity-50 transition"
            >
              {loading ? "Deleting..." : "Delete Request"}
            </button>
          )}
        </section>

        {user && !isRequestOwner && !emailVerified && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            You must verify your email address before submitting an offer.
          </div>
        )}

        {!user && (
          <div className="bg-blue-50 border border-blue-100 text-blue-900 p-4 rounded-xl">
            You must log in to submit an offer.
          </div>
        )}

        {user && !isRequestOwner && emailVerified && (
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

        {matches.length > 0 && isRequestOwner && (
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
