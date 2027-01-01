import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { auth, db } from "../../../firebase/firebaseConfig";
import { doc, getDoc, updateDoc } from "firebase/firestore";

export default function OfferDetails() {
  const router = useRouter();
  const { id } = router.query;

  const [offer, setOffer] = useState(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const [relatedRecord, setRelatedRecord] = useState(null);
  const [relatedRecordType, setRelatedRecordType] = useState("");
  const [requestTitle, setRequestTitle] = useState("");
  const [offererName, setOffererName] = useState("");
  const [tripOwnerName, setTripOwnerName] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

  const formatDate = (value) => {
    if (!value) return "-";

    if (typeof value === "string") return value;

    if (value?.toDate) {
      return value.toDate().toLocaleDateString("en-GB");
    }

    if (value instanceof Date) {
      return value.toLocaleDateString("en-GB");
    }

    return "-";
  };

  const fetchOffer = async () => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const docRef = doc(db, "teklifler", id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        setError("Offer not found.");
        return;
      }

      const data = docSnap.data();

      setOffer(data);
      setPrice(data.fiyat?.toString() || "");
      setNote(data.not || "");
      setDate(
        typeof data.tarih === "string" ? data.tarih : ""
      );

      setAuthorized(
        !!auth.currentUser &&
        auth.currentUser.uid === data.teklifVerenId
      );

      if (data.talepId) {
        const requestRef = doc(db, "talepler", data.talepId);
        const requestSnap = await getDoc(requestRef);

        if (requestSnap.exists()) {
          const requestData = requestSnap.data();

          setRelatedRecord(requestData);
          setRelatedRecordType("Request");
          setRequestTitle(requestData.baslik || "Request Title");
        }
      } else if (data.yolculukId) {
        const tripRef = doc(db, "yolculuklar", data.yolculukId);
        const tripSnap = await getDoc(tripRef);

        if (tripSnap.exists()) {
          const tripData = tripSnap.data();

          setRelatedRecord(tripData);
          setRelatedRecordType("Trip");

          if (tripData.kullaniciId) {
            const ownerRef = doc(
              db,
              "kullanicilar",
              tripData.kullaniciId
            );

            const ownerSnap = await getDoc(ownerRef);

            if (ownerSnap.exists()) {
              setTripOwnerName(
                ownerSnap.data().adSoyad || "Unknown"
              );
            }
          }
        }
      }

      if (data.teklifVerenId) {
        const userRef = doc(
          db,
          "kullanicilar",
          data.teklifVerenId
        );

        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          setOffererName(
            userSnap.data().adSoyad || "Unknown"
          );
        }
      }
    } catch (error) {
      console.error("Error fetching offer:", error);
      setError(
        `Loading error: ${error.code || ""} ${error.message || ""}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (router.isReady && id) {
      fetchOffer();
    }
  }, [router.isReady, id]);

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (date && date < todayStr) {
      alert("The delivery date cannot be earlier than today.");
      return;
    }

    try {
      await updateDoc(doc(db, "teklifler", id), {
        fiyat: parseFloat(price),
        not: note || "",
        tarih: date || "",
      });

      alert("Offer updated successfully.");
      fetchOffer();
    } catch (error) {
      console.error("Error updating offer:", error);
      alert("An error occurred while updating the offer.");
    }
  };

  if (!router.isReady || loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-slate-600">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-6 shadow-sm text-red-600">
          <p>{error || "Offer not found."}</p>
        </div>
      </div>
    );
  }

  const relatedTitle =
    relatedRecord?.baslik ||
    (relatedRecordType === "Trip"
      ? `${relatedRecord?.kalkis || ""} → ${relatedRecord?.varis || ""}`
      : requestTitle || "-");

  const infoRow = (title, value) => (
    <div className="py-2 border-b border-slate-100 last:border-0">
      <p className="text-xs font-medium text-slate-500 mb-1">
        {title}
      </p>
      <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap break-words">
        {value}
      </p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="max-w-2xl mx-auto">
        <div className="bg-[#12345A] text-white rounded-2xl p-6 mb-6 shadow-sm">
          <h1 className="text-2xl font-bold">Offer Details</h1>
          <p className="text-blue-100 text-sm mt-2">
            Offer and related listing information
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
          <h2 className="text-lg font-bold text-[#12345A] mb-4">
            {relatedRecordType || "Related Listing"}
          </h2>

          {infoRow("Title / Route", relatedTitle)}

          {relatedRecord?.aciklama &&
            infoRow("Description", relatedRecord.aciklama)}

          {relatedRecord?.kalkis &&
            infoRow("Departure", relatedRecord.kalkis)}

          {relatedRecord?.varis &&
            infoRow("Arrival", relatedRecord.varis)}

          {relatedRecord?.tarih &&
            infoRow(
              "Trip Date",
              formatDate(relatedRecord.tarih)
            )}

          {relatedRecord?.not &&
            infoRow("Trip Note", relatedRecord.not)}

          {infoRow("Offered By", offererName || "-")}

          {relatedRecordType === "Trip" &&
            infoRow(
              "Trip Owner",
              tripOwnerName || "-"
            )}

          {offer.tarih &&
            infoRow(
              "Delivery Date",
              formatDate(offer.tarih)
            )}

          {offer.kalkisUlke &&
            infoRow("Departure Country", offer.kalkisUlke)}

          {offer.varisUlke &&
            infoRow("Destination Country", offer.varisUlke)}

          {offer.tahminiTarih &&
            infoRow(
              "Estimated Arrival Date",
              formatDate(offer.tahminiTarih)
            )}

          {offer.fiyat !== undefined &&
            infoRow("Offer Price", `₺${offer.fiyat}`)}

          {offer.not &&
            infoRow("Offer Note", offer.not)}

          {typeof offer.mesajSayisi === "number" &&
            infoRow("Message Count", offer.mesajSayisi)}
        </div>

        {authorized ? (
          <form
            onSubmit={handleUpdate}
            className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-[#12345A]">
                Edit Offer
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                You can update your offer details.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={todayStr}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Price (₺)
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Note
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                rows={4}
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#12345A] text-white font-semibold px-5 py-3 rounded-xl hover:bg-[#1b4778] transition"
            >
              Update Offer
            </button>
          </form>
        ) : (
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-[#12345A]">
            This offer does not belong to you. You can only view it.
          </div>
        )}
      </div>
    </div>
  );
}


