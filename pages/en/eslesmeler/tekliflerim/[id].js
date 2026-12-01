
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { auth, db } from "../../../../firebase/firebaseConfig";
import { doc, getDoc, updateDoc } from "firebase/firestore";

export default function OfferDetail() {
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

  const todayStr = new Date().toISOString().split("T")[0];

  const fetchOffer = async () => {
    if (!id) return;

    try {
      const docRef = doc(db, "teklifler", id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) return;

      const data = docSnap.data();

      setOffer(data);
      setPrice(data.fiyat?.toString() || "");
      setNote(data.not || "");
      setDate(data.tarih || "");

      const user = auth.currentUser;
      setAuthorized(
        !!user && user.uid === data.teklifVerenId
      );

      // Related request information
      if (data.talepId) {
        const requestRef = doc(db, "talepler", data.talepId);
        const requestSnap = await getDoc(requestRef);

        if (requestSnap.exists()) {
          const requestData = requestSnap.data();

          setRelatedRecord(requestData);
          setRelatedRecordType("Request");
          setRequestTitle(
            requestData.baslik || "Request Title"
          );
        }
      }

      // Related trip information
      else if (data.yolculukId) {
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

      // Offer owner information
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
    }
  };

  useEffect(() => {
    fetchOffer();
  }, [id]);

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

      alert("Offer updated.");
      fetchOffer();
    } catch (error) {
      console.error("Error updating offer:", error);
      alert("An error occurred while updating the offer.");
    }
  };

  if (!offer) return <p className="p-4">Loading...</p>;

  const relatedTitle =
    relatedRecord?.baslik ||
    (relatedRecordType === "Trip"
      ? `${relatedRecord?.kalkis || ""} → ${relatedRecord?.varis || ""}`
      : requestTitle || "-");

  return (
    <div className="p-4 max-w-xl mx-auto">
      <div className="bg-gray-50 border p-4 rounded mb-6 space-y-2">

        <p>
          <strong>{relatedRecordType || "Related record"}:</strong>{" "}
          {relatedTitle}
        </p>

        {relatedRecord?.aciklama && (
          <p>
            <strong>Description:</strong>{" "}
            {relatedRecord.aciklama}
          </p>
        )}

        {relatedRecord?.kalkis && (
          <p>
            <strong>Departure:</strong> {relatedRecord.kalkis}
          </p>
        )}

        {relatedRecord?.varis && (
          <p>
            <strong>Destination:</strong> {relatedRecord.varis}
          </p>
        )}

        {relatedRecord?.tarih && (
          <p>
            <strong>Trip Date:</strong> {relatedRecord.tarih}
          </p>
        )}

        {relatedRecord?.not && (
          <p>
            <strong>Trip Note:</strong> {relatedRecord.not}
          </p>
        )}

        <p>
          <strong>Offer Provider:</strong> {offererName || "-"}
        </p>

        {relatedRecordType === "Trip" && (
          <p>
            <strong>Trip Owner:</strong> {tripOwnerName || "-"}
          </p>
        )}

        {offer.tarih && (
          <p>
            <strong>Delivery Date:</strong> {offer.tarih}
          </p>
        )}

        {offer.kalkisUlke && (
          <p>
            <strong>Departure Country:</strong> {offer.kalkisUlke}
          </p>
        )}

        {offer.varisUlke && (
          <p>
            <strong>Destination Country:</strong> {offer.varisUlke}
          </p>
        )}

        {offer.tahminiTarih && (
          <p>
            <strong>Estimated Arrival Date:</strong> {offer.tahminiTarih}
          </p>
        )}

        {offer.fiyat !== undefined && (
          <p>
            <strong>Offer Price:</strong> ₺{offer.fiyat}
          </p>
        )}

        {offer.not && (
          <p>
            <strong>Offer Note:</strong> {offer.not}
          </p>
        )}

        {typeof offer.mesajSayisi === "number" && (
          <p>
            <strong>Message Count:</strong> {offer.mesajSayisi}
          </p>
        )}
      </div>

      {authorized ? (
        <form
          onSubmit={handleUpdate}
          className="space-y-4 bg-white p-4 border rounded shadow-sm"
        >
          <div>
            <label className="block text-sm font-medium mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={todayStr}
              className="w-full p-2 border rounded"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Price (₺)
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full p-2 border rounded"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Note
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full p-2 border rounded"
              rows={4}
            />
          </div>

          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          >
            Update Offer
          </button>
        </form>
      ) : (
        <p className="text-red-600 text-sm">
          This offer does not belong to you. You can only view it.
        </p>
      )}
    </div>
  );
}
