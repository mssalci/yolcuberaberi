
import { useRouter } from "next/router";
import Head from "next/head";
import { useEffect, useState } from "react";
import {
  doc,
  getDoc,
  addDoc,
  collection,
  serverTimestamp,
  query,
  where,
  getDocs,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { format } from "date-fns";
import { auth, db } from "../../../../firebase/firebaseConfig";

export default function RecordDetail() {
  const router = useRouter();
  const { id, tur } = router.query;

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offers, setOffers] = useState([]);
  const [offerData, setOfferData] = useState({
    fiyat: "",
    not: "",
    tarih: "",
  });

  const handleOfferChange = (e) => {
    setOfferData({
      ...offerData,
      [e.target.name]: e.target.value,
    });
  };

  const fetchOffers = async () => {
    if (!id || !tur) return;

    const field = tur === "yolculuk" ? "yolculukId" : "talepId";

    const q = query(
      collection(db, "teklifler"),
      where(field, "==", id)
    );

    const querySnapshot = await getDocs(q);

    const list = querySnapshot.docs.map((offerDoc) => ({
      id: offerDoc.id,
      ...offerDoc.data(),
    }));

    setOffers(list);
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();

    const user = auth.currentUser;

    if (!user) {
      return alert("Please log in.");
    }

    if (record.kullaniciId === user.uid) {
      return alert("You cannot submit an offer for your own listing.");
    }

    try {
      const offer = {
        ...offerData,
        kullaniciId: user.uid,
        olusturmaZamani: serverTimestamp(),
        kabulEdildi: false,
      };

      offer[tur === "yolculuk" ? "yolculukId" : "talepId"] = id;

      await addDoc(collection(db, "teklifler"), offer);

      alert("Your offer has been submitted successfully!");

      setOfferData({
        fiyat: "",
        not: "",
        tarih: "",
      });

      await fetchOffers();
    } catch (error) {
      alert("Could not submit the offer: " + error.message);
    }
  };

  const handleAcceptOffer = async (offer) => {
    try {
      await updateDoc(doc(db, "teklifler", offer.id), {
        kabulEdildi: true,
        kabulZamani: serverTimestamp(),
      });

      await addDoc(collection(db, "eslesmeler"), {
        [tur === "yolculuk" ? "yolculukId" : "talepId"]: id,
        teklifId: offer.id,
        teklifVerenId: offer.kullaniciId,
        teklifSahibiId: record.kullaniciId,
        tur,
        olusturmaZamani: serverTimestamp(),
      });

      alert("The offer has been accepted and a match has been created.");

      await fetchOffers();
    } catch (error) {
      alert("Error: " + error.message);
    }
  };

const handleDeleteRecord = async () => {
  const confirmed = confirm(
    tur === "yolculuk"
      ? "Are you sure you want to delete this trip?"
      : "Are you sure you want to delete this request?"
  );

  if (!confirmed) return;

  try {
    const collectionName =
      tur === "yolculuk" ? "yolculuklar" : "talepler";

    const field =
      tur === "yolculuk" ? "yolculukId" : "talepId";

    // Find related offers
    const offerQuery = query(
      collection(db, "teklifler"),
      where(field, "==", id)
    );

    const offerSnapshot = await getDocs(offerQuery);

    // Find related matches
    const matchQuery = query(
      collection(db, "eslesmeler"),
      where(field, "==", id)
    );

    const matchSnapshot = await getDocs(matchQuery);

    // Include matches linked through offers
    const matchMap = new Map();

    matchSnapshot.docs.forEach((matchDoc) => {
      matchMap.set(matchDoc.id, matchDoc);
    });

    const offerIds = offerSnapshot.docs.map(
      (offerDoc) => offerDoc.id
    );

    for (const offerId of offerIds) {
      const q = query(
        collection(db, "eslesmeler"),
        where("teklifId", "==", offerId)
      );

      const snapshot = await getDocs(q);

      snapshot.docs.forEach((matchDoc) => {
        matchMap.set(matchDoc.id, matchDoc);
      });
    }

    // Delete chat messages, chat documents and matches
    for (const matchDoc of matchMap.values()) {
      const chatRef = doc(db, "chat", matchDoc.id);
      const messagesRef = collection(
        db,
        "chat",
        matchDoc.id,
        "messages"
      );

      const messagesSnapshot = await getDocs(messagesRef);

      for (const messageDoc of messagesSnapshot.docs) {
        await deleteDoc(messageDoc.ref);
      }

      await deleteDoc(chatRef);
      await deleteDoc(matchDoc.ref);
    }

    // Delete related offers
    for (const offerDoc of offerSnapshot.docs) {
      await deleteDoc(offerDoc.ref);
    }

    // Delete the main request or trip
    await deleteDoc(doc(db, collectionName, id));

    alert(
      tur === "yolculuk"
        ? "The trip and related records have been deleted."
        : "The request and related records have been deleted."
    );

    router.push("/en/profil");
  } catch (error) {
    alert("Deletion failed: " + error.message);
  }
};


  useEffect(() => {
    const fetchRecord = async () => {
      if (!router.isReady || !id || !tur) return;

      try {
        const collectionName =
          tur === "yolculuk" ? "yolculuklar" : "talepler";

        const ref = doc(db, collectionName, id);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          setRecord({
            id: snap.id,
            ...snap.data(),
          });

          await fetchOffers();
        } else {
          alert("Listing not found.");
        }
      } catch (error) {
        console.error("Error fetching listing:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [router.isReady, id, tur]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-center text-slate-600">
          Loading...
        </div>
      </main>
    );
  }

  if (!record) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-center text-red-600">
          Listing not found.
        </div>
      </main>
    );
  }

  const isOwner = auth.currentUser?.uid === record.kullaniciId;

  const infoRow = (label, value) => (
    <div className="py-2 border-b border-slate-100 last:border-0">
      <p className="text-xs font-medium text-slate-500 mb-1">
        {label}
      </p>
      <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap break-words">
        {value}
      </p>
    </div>
  );

  return (
    <>
      <Head>
        <title>
          {record.baslik || "Trip"} | ALONGET
        </title>
      </Head>

      <main className="min-h-screen bg-slate-50 px-4 py-6">
        <div className="max-w-3xl mx-auto">
          <div className="bg-[#12345A] text-white rounded-2xl p-6 mb-6 shadow-sm">
            <h1 className="text-2xl font-bold">
              {record.baslik || "Trip Details"}
            </h1>
            <p className="text-blue-100 text-sm mt-2">
              View listing details and manage offers.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[#12345A]">
                {tur === "yolculuk" ? "Trip Details" : "Request Details"}
              </h2>

              {isOwner && (
                <button
                  onClick={handleDeleteRecord}
                  className="shrink-0 border border-red-200 text-red-600 bg-white px-3 py-2 rounded-xl text-sm font-semibold hover:bg-red-50 transition"
                >
                  Delete Listing
                </button>
              )}
            </div>

            {tur === "yolculuk" ? (
              <>
                {infoRow("Departure", record.kalkis || "-")}
                {infoRow("Destination", record.varis || "-")}
                {infoRow("Date", record.tarih || "-")}
                {infoRow("Note", record.not || "-")}
              </>
            ) : (
              <>
                {infoRow("Description", record.aciklama || "-")}
                {infoRow("Country", record.ulke || "-")}
                {infoRow(
                  "Date",
                  record.tarih?.toDate?.()
                    ? format(record.tarih.toDate(), "dd.MM.yyyy HH:mm")
                    : "Unknown"
                )}
              </>
            )}
          </div>

          {!isOwner && (
            <form
              onSubmit={handleOfferSubmit}
              className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-8 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold text-[#12345A]">
                  Submit an Offer
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Enter your offer details below.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Price
                </label>
                <input
                  type="text"
                  name="fiyat"
                  value={offerData.fiyat}
                  onChange={handleOfferChange}
                  placeholder="Price"
                  className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Note
                </label>
                <input
                  type="text"
                  name="not"
                  value={offerData.not}
                  onChange={handleOfferChange}
                  placeholder="Note"
                  className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Delivery Date
                </label>
                <input
                  type="date"
                  name="tarih"
                  value={offerData.tarih}
                  onChange={handleOfferChange}
                  className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-[#12345A] text-white font-semibold px-5 py-3 rounded-xl hover:bg-[#1b4778] transition"
              >
                Send Offer
              </button>
            </form>
          )}

          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#12345A]">
                Received Offers
              </h2>
              <span className="text-sm text-slate-500">
                {offers.length} offers
              </span>
            </div>

            {offers.length === 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-sm text-center text-slate-500">
                No offers yet.
              </div>
            )}

            <div className="space-y-4">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm"
                >
                  <div className="bg-blue-50 rounded-xl p-4 space-y-3">
                    {infoRow("Price", offer.fiyat || "-")}
                    {infoRow("Note", offer.not || "-")}
                    {infoRow("Delivery Date", offer.tarih || "-")}
                  </div>

                  {!offer.kabulEdildi ? (
                    isOwner && (
                      <button
                        onClick={() => handleAcceptOffer(offer)}
                        className="mt-4 w-full bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                      >
                        Accept Offer
                      </button>
                    )
                  ) : (
                    <div className="mt-4 bg-blue-50 border border-blue-100 rounded-xl p-3 text-sm font-semibold text-[#12345A]">
                      This offer has been accepted.
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
