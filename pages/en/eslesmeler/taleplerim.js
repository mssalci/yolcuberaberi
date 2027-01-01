import { useEffect, useState } from "react";
import { auth, db } from "../../../firebase/firebaseConfig";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import Link from "next/link";

export default function MyRequests() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [requests, setRequests] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((usr) => {
      setUser(usr);
      setAuthChecked(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const fetchData = async () => {
      try {
        const requestSnap = await getDocs(
          query(
            collection(db, "talepler"),
            where("kullaniciId", "==", user.uid)
          )
        );

        const requestsArr = [];

        for (const requestDoc of requestSnap.docs) {
          const requestData = requestDoc.data();

          const offerSnap = await getDocs(
            query(
              collection(db, "teklifler"),
              where("talepId", "==", requestDoc.id)
            )
          );

          const offers = await Promise.all(
            offerSnap.docs.map(async (offerDoc) => {
              const matchSnap = await getDocs(
                query(
                  collection(db, "eslesmeler"),
                  where("teklifId", "==", offerDoc.id)
                )
              );

              const offerData = offerDoc.data();
              const match = matchSnap.docs[0]?.data();

              const offererId =
                match?.teklifVerenId || offerData.teklifVerenId;

              let offererName = "Unknown";

              if (offererId) {
                const userSnap = await getDoc(
                  doc(db, "kullanicilar", offererId)
                );

                if (userSnap.exists()) {
                  offererName =
                    userSnap.data().adSoyad || "Unknown";
                }
              }

              return {
                id: offerDoc.id,
                ...offerData,
                offererName,
                matchId: matchSnap.docs[0]?.id || null,
              };
            })
          );

          requestsArr.push({
            id: requestDoc.id,
            ...requestData,
            teklifler: offers,
          });
        }

        const tripSnap = await getDocs(
          query(
            collection(db, "yolculuklar"),
            where("kullaniciId", "==", user.uid)
          )
        );

        const tripsArr = [];

        for (const tripDoc of tripSnap.docs) {
          const tripData = tripDoc.data();

          const offerSnap = await getDocs(
            query(
              collection(db, "teklifler"),
              where("yolculukId", "==", tripDoc.id)
            )
          );

          const offers = await Promise.all(
            offerSnap.docs.map(async (offerDoc) => {
              const matchSnap = await getDocs(
                query(
                  collection(db, "eslesmeler"),
                  where("teklifId", "==", offerDoc.id)
                )
              );

              const offerData = offerDoc.data();
              const match = matchSnap.docs[0]?.data();

              const offererId =
                match?.teklifVerenId || offerData.teklifVerenId;

              let offererName = "Unknown";

              if (offererId) {
                const userSnap = await getDoc(
                  doc(db, "kullanicilar", offererId)
                );

                if (userSnap.exists()) {
                  offererName =
                    userSnap.data().adSoyad || "Unknown";
                }
              }

              return {
                id: offerDoc.id,
                ...offerData,
                offererName,
                matchId: matchSnap.docs[0]?.id || null,
              };
            })
          );

          tripsArr.push({
            id: tripDoc.id,
            ...tripData,
            teklifler: offers,
          });
        }

        setRequests(requestsArr);
        setTrips(tripsArr);
      } catch (err) {
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const deleteItem = async (itemType, itemId) => {
    const itemName = itemType === "talep" ? "request" : "trip";

    if (
      !confirm(
        `Are you sure you want to delete this ${itemName} and its related offers?`
      )
    ) {
      return;
    }

    try {
      const offerQuery = query(
        collection(db, "teklifler"),
        where(
          itemType === "talep" ? "talepId" : "yolculukId",
          "==",
          itemId
        )
      );

      const offerSnap = await getDocs(offerQuery);

      for (const offerDoc of offerSnap.docs) {
        const matchSnap = await getDocs(
          query(
            collection(db, "eslesmeler"),
            where("teklifId", "==", offerDoc.id)
          )
        );

        for (const matchDoc of matchSnap.docs) {
          const messagesSnap = await getDocs(
            collection(db, "chat", matchDoc.id, "messages")
          );

          for (const messageDoc of messagesSnap.docs) {
            await deleteDoc(messageDoc.ref);
          }

          await deleteDoc(doc(db, "eslesmeler", matchDoc.id));
        }

        await deleteDoc(doc(db, "teklifler", offerDoc.id));
      }

      await deleteDoc(
        doc(
          db,
          itemType === "talep" ? "talepler" : "yolculuklar",
          itemId
        )
      );

      if (itemType === "talep") {
        setRequests((prev) =>
          prev.filter((item) => item.id !== itemId)
        );
      } else {
        setTrips((prev) =>
          prev.filter((item) => item.id !== itemId)
        );
      }

      alert(
        `The ${itemName} and its related offers have been deleted.`
      );
    } catch (err) {
      console.error("Error deleting item:", err);
      alert("An error occurred while deleting the item.");
    }
  };

  if (!authChecked) return null;

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5">
            <p className="mb-3 text-slate-700">
              You need to log in to view your requests and trips.
            </p>
            <Link
              href="/en/giris"
              className="inline-block rounded-lg bg-[#12345A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b4777]"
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

  const sectionTitle =
    "mb-4 text-xl font-bold text-[#12345A]";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 rounded-2xl bg-[#12345A] p-6 text-white shadow-md">
          <h1 className="text-2xl font-bold">
            My Requests & Trips
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Track your requests, trips and received offers here.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
            Loading...
          </div>
        ) : (
          <>
            <section className="mb-10">
              <h2 className={sectionTitle}>My Requests</h2>

              {requests.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
                  You don't have any requests yet.
                </div>
              ) : (
                <ul className="space-y-4">
                  {requests.map((request) => (
                    <li key={request.id} className={cardStyle}>
                      <div className="border-b border-slate-100 pb-3">
                        <h3 className="mt-1 text-lg font-bold text-[#12345A]">
                          {request.baslik || "-"}
                        </h3>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className={infoStyle}>
                          <p className="mb-1 font-semibold text-slate-500">
                            Description
                          </p>
                          <p>{request.aciklama || "-"}</p>
                        </div>

                        <div className={infoStyle}>
                          <p className="mb-1 font-semibold text-slate-500">
                            Country / City
                          </p>
                          <p>{request.ulke || "-"}</p>
                        </div>

                        <div className={infoStyle}>
                          <p className="mb-1 font-semibold text-slate-500">
                            Budget
                          </p>
                          <p className="font-semibold text-[#12345A]">
                            {request.butce ? `₺${request.butce}` : "-"}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-3 font-semibold text-[#12345A]">
                          Offers Received
                        </p>

                        {request.teklifler.length === 0 ? (
                          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
                            No offers yet.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {request.teklifler.map((offer) => (
                              <li
                                key={offer.id}
                                className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"
                              >
                                <div className="space-y-1 text-sm text-slate-600">
                                  <p className="font-semibold text-slate-800">
                                    Price: ₺{offer.fiyat ?? "-"}
                                  </p>
                                  <p>
                                    Offered By: {offer.offererName || "Unknown"}
                                  </p>
                                  <p>
                                    Delivery Date: {offer.tarih || "-"}
                                  </p>
                                  <p>
                                    Note: {offer.not || "-"}
                                  </p>
                                </div>

                                {offer.matchId ? (
                                  <Link
                                    href={`/en/chat/${offer.matchId}`}
                                    className="mt-3 inline-block rounded-xl bg-[#12345A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                                  >
                                    Go to Chat
                                  </Link>
                                ) : (
                                  <span className="mt-3 inline-block text-xs text-slate-500">
                                    No match has been created yet.
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <button
                          onClick={() => deleteItem("talep", request.id)}
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          Delete Request
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className={sectionTitle}>My Trips</h2>

              {trips.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
                  You don't have any trips yet.
                </div>
              ) : (
                <ul className="space-y-4">
                  {trips.map((trip) => (
                    <li key={trip.id} className={cardStyle}>
                      <div className="border-b border-slate-100 pb-3">
                        <h3 className="text-lg font-bold text-[#12345A]">
                          {trip.kalkis || "-"} → {trip.varis || "-"}
                        </h3>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="rounded-xl bg-slate-50 p-4">
                          <p className="mb-1 text-xs text-slate-500">
                            Trip Date
                          </p>
                          <p className="font-medium text-slate-800">
                            {trip.tarih || "-"}
                          </p>
                        </div>

                        <div className="mt-3 rounded-xl bg-slate-50 p-4">
                          <p className="mb-1 text-xs text-slate-500">
                            Note
                          </p>
                          <p className="whitespace-pre-wrap text-slate-800">
                            {trip.not || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-3 font-semibold text-[#12345A]">
                          Offers Received
                        </p>

                        {trip.teklifler.length === 0 ? (
                          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
                            No offers yet.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {trip.teklifler.map((offer) => (
                              <li
                                key={offer.id}
                                className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"
                              >
                                <div className="space-y-1 text-sm text-slate-600">
                                  <p className="font-semibold text-slate-800">
                                    Price: ₺{offer.fiyat ?? "-"}
                                  </p>
                                  <p>
                                    Offered By: {offer.offererName || "Unknown"}
                                  </p>
                                  <p>
                                    Delivery Date: {offer.tarih || "-"}
                                  </p>
                                  <p>
                                    Note: {offer.not || "-"}
                                  </p>
                                </div>

                                {offer.matchId ? (
                                  <Link
                                    href={`/en/chat/${offer.matchId}`}
                                    className="mt-3 inline-block rounded-xl bg-[#12345A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                                  >
                                    Go to Chat
                                  </Link>
                                ) : (
                                  <span className="mt-3 inline-block text-xs text-slate-500">
                                    No match has been created yet.
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <button
                          onClick={() => deleteItem("yolculuk", trip.id)}
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          Delete Trip
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}



